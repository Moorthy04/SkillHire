"""What an HR person sees first: what needs them, how each live job is moving, and what just happened."""

from collections import Counter
from datetime import timedelta

from django.utils import timezone

from apps.assessments.models import Attempt, Round, RoundStatus
from apps.interviews.models import LiveSession, SessionStatus
from apps.jobs.models import JobStatus
from apps.offers.models import Offer, OfferStatus

from .models import Application, ApplicationStatus, ProgressStatus, StatusChange

DECISION = (ApplicationStatus.FINAL_REVIEW, ApplicationStatus.SELECTED, ApplicationStatus.ON_HOLD,
            ApplicationStatus.OFFERED, ApplicationStatus.HIRED)
FINISHED = (ProgressStatus.COMPLETED, ProgressStatus.QUALIFIED, ProgressStatus.NOT_QUALIFIED, ProgressStatus.ABSENT)


def person(user, request):
    avatar = request.build_absolute_uri(user.avatar.url) if user.avatar else None
    return {"id": user.id, "name": user.full_name, "avatar": avatar}


def job_ref(job):
    return {"id": job.id, "title": job.title}


def round_ref(rnd):
    return {"id": rnd.id, "title": rnd.title, "order": rnd.order, "round_type": rnd.round_type}


def attention(company, request):
    """The things only HR can move forward, most urgent first."""
    now = timezone.now()
    items = []

    for rnd in Round.objects.filter(job__company=company, status=RoundStatus.OPEN).select_related("job"):
        progress = list(rnd.progress.select_related("application__candidate"))
        counts = Counter(p.status for p in progress)
        done = sum(counts[s] for s in FINISHED)
        people = [person(p.application.candidate, request) for p in progress[:5]]
        base = {"job": job_ref(rnd.job), "round": round_ref(rnd), "done": done, "total": len(progress),
                "people": people, "closes_at": rnd.closes_at}
        if rnd.is_assessment:
            ready = (rnd.closes_at and rnd.closes_at <= now) or (progress and done == len(progress))
            items.append({**base, "kind": "results" if ready else "test_running"})
        elif counts[ProgressStatus.INVITED]:
            waiting = [p for p in progress if p.status == ProgressStatus.INVITED]
            items.append({**base, "kind": "schedule", "count": len(waiting),
                          "people": [person(p.application.candidate, request) for p in waiting[:5]]})
        elif progress and done == len(progress):
            items.append({**base, "kind": "results"})

    deciding = (Application.objects.filter(job__company=company, status=ApplicationStatus.FINAL_REVIEW)
                .select_related("candidate", "job"))
    by_job = {}
    for app in deciding:
        by_job.setdefault(app.job, []).append(app)
    for job, apps in by_job.items():
        items.append({"kind": "decide", "job": job_ref(job), "count": len(apps),
                      "people": [person(a.candidate, request) for a in apps[:5]]})

    for job in company.jobs.filter(status=JobStatus.PUBLISHED).prefetch_related("rounds"):
        first = min(job.rounds.all(), key=lambda r: r.order, default=None)
        waiting = list(job.applications.filter(status=ApplicationStatus.APPLIED).select_related("candidate")[:50])
        if waiting and first and first.status == RoundStatus.DRAFT:
            items.append({"kind": "start", "job": job_ref(job), "round": round_ref(first), "count": len(waiting),
                          "people": [person(a.candidate, request) for a in waiting[:5]]})

    offers = list(Offer.objects.filter(application__job__company=company, status=OfferStatus.SENT)
                  .select_related("application__candidate", "application__job"))
    if offers:
        items.append({"kind": "offers", "count": len(offers), "respond_by": min(o.respond_by for o in offers),
                      "people": [person(o.application.candidate, request) for o in offers[:5]]})

    for job in company.jobs.filter(status=JobStatus.DRAFT):
        items.append({"kind": "draft", "job": job_ref(job), "rounds": job.rounds.count()})

    order = {"results": 0, "decide": 1, "schedule": 2, "start": 3, "offers": 4, "test_running": 5, "draft": 6}
    return sorted(items, key=lambda i: order[i["kind"]])


def job_boards(company, request):
    """Each live job as a small board: how many people sit in each column right now."""
    boards = []
    week_ago = timezone.now() - timedelta(days=7)
    jobs = company.jobs.filter(status=JobStatus.PUBLISHED).order_by("-published_at").prefetch_related("rounds")
    for job in jobs:
        apps = list(job.applications.select_related("candidate").order_by("-created_at"))
        rounds = sorted(job.rounds.all(), key=lambda r: r.order)
        statuses = Counter(a.status for a in apps)
        in_round = Counter(a.current_round_id for a in apps if a.status == ApplicationStatus.IN_PROGRESS)
        columns = [{"key": "applied", "title": "Applied", "count": statuses[ApplicationStatus.APPLIED]}]
        columns += [{"key": f"r{r.id}", "title": r.title, "round_type": r.round_type, "status": r.status,
                     "count": in_round[r.id]} for r in rounds]
        columns.append({"key": "decision", "title": "Decision", "count": sum(statuses[s] for s in DECISION)})
        current = next((r for r in rounds if r.status == RoundStatus.OPEN), None)
        upcoming = next((r for r in rounds if r.status == RoundStatus.DRAFT), None)
        boards.append({
            "id": job.id, "title": job.title, "department": job.department, "location": job.location,
            "work_mode": job.work_mode, "deadline": job.deadline, "applicants": len(apps),
            "new_this_week": sum(a.created_at >= week_ago for a in apps), "columns": columns,
            "current_round": round_ref(current) if current else None,
            "progress": round_progress(current) if current else None,
            "next_round": round_ref(upcoming) if upcoming else None,
            "deciding": statuses[ApplicationStatus.FINAL_REVIEW] + statuses[ApplicationStatus.ON_HOLD],
            "offers_out": statuses[ApplicationStatus.OFFERED], "hired": statuses[ApplicationStatus.HIRED],
            "people": [person(a.candidate, request) for a in apps[:5]],
        })
    return boards


def round_progress(rnd):
    """How far a running round has got: finished, booked and still to book."""
    counts = Counter(rnd.progress.values_list("status", flat=True))
    return {"done": sum(counts[s] for s in FINISHED), "total": sum(counts.values()),
            "scheduled": counts[ProgressStatus.SCHEDULED], "waiting": counts[ProgressStatus.INVITED],
            "closes_at": rnd.closes_at}


def activity(company, request, by=None, limit=14):
    """Recent events, with bursts (a round opening for everyone at once) folded into one line."""
    changes = (StatusChange.objects.filter(application__job__company=company)
               .select_related("application__candidate", "application__job", "round", "changed_by")
               .order_by("-created_at"))
    attempts = (Attempt.objects.filter(round__job__company=company, submitted_at__isnull=False)
                .select_related("application__candidate", "round__job").order_by("-submitted_at"))
    if by is not None:
        changes = changes.filter(changed_by=by)
        attempts = attempts.none()
    raw = [{
        "at": c.created_at, "kind": c.to_status, "job": job_ref(c.application.job),
        "round": c.round.title if c.round else None, "application_id": c.application_id,
        "by": c.changed_by.full_name if c.changed_by and c.changed_by_id != c.application.candidate_id else None,
        "person": person(c.application.candidate, request),
    } for c in changes[:80]]
    raw += [{
        "at": a.submitted_at, "kind": "test_submitted", "job": job_ref(a.round.job), "round": a.round.title,
        "application_id": a.application_id, "by": None, "person": person(a.application.candidate, request),
        "score": round(float(100 * a.score / a.max_score)) if a.max_score else None,
    } for a in attempts[:40]]
    raw.sort(key=lambda e: e["at"], reverse=True)

    events = []
    for event in raw:
        last = events[-1] if events else None
        if (last and last["kind"] == event["kind"] and last["job"]["id"] == event["job"]["id"]
                and last["round"] == event["round"] and last["at"] - event["at"] <= timedelta(minutes=10)
                and event["kind"] != "test_submitted"):
            if all(p["id"] != event["person"]["id"] for p in last["people"]):
                last["people"].append(event["person"])
            continue
        events.append({**{k: v for k, v in event.items() if k != "person"}, "people": [event["person"]]})
        if len(events) == limit:
            break
    return events


def schedule(company, request, interviewer=None, days=14):
    """Live sessions and test windows coming up, soonest first."""
    now = timezone.now()
    until = now + timedelta(days=days)
    sessions = (LiveSession.objects.filter(round__job__company=company, status=SessionStatus.SCHEDULED,
                                           scheduled_at__gte=now - timedelta(hours=1), scheduled_at__lte=until)
                .select_related("application__candidate", "round__job", "interviewer").order_by("scheduled_at"))
    if interviewer is not None:
        sessions = sessions.filter(interviewer=interviewer)
    items = [{
        "kind": "session", "id": s.id, "at": s.scheduled_at, "minutes": s.duration_minutes,
        "round": round_ref(s.round), "job": job_ref(s.round.job), "person": person(s.application.candidate, request),
        "interviewer": s.interviewer.full_name if s.interviewer else None, "application_id": s.application_id,
    } for s in sessions[:12]]
    if interviewer is None:
        for rnd in Round.objects.filter(job__company=company, status=RoundStatus.OPEN, closes_at__gte=now,
                                        closes_at__lte=until).select_related("job"):
            if rnd.is_assessment:
                items.append({"kind": "closes", "id": rnd.id, "at": rnd.closes_at, "round": round_ref(rnd),
                              "job": job_ref(rnd.job)})
    return sorted(items, key=lambda i: i["at"])

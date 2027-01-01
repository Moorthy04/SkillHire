"""The round-by-round pipeline: open a round, grade attempts, apply the cutoff, advance."""

import math
from datetime import timedelta
import random
from decimal import Decimal

from django.db import transaction
from django.db.models import F, Q
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from apps.applications.models import Application, ApplicationStatus, ProgressStatus, RoundProgress
from apps.applications.services import change_status
from apps.notifications.services import notify, reply_to_for

from .models import (
    ASSESSMENT_TYPES, FLAGGED_KINDS, PROBLEM_KINDS, VIOLATION_KINDS, Answer, Attempt, AttemptStatus, CutoffType, Question,
    QuestionKind, Round, RoundStatus, ScheduleMode, TestCase,
)
from .data_runner import run_data_against
from .runner import run_against

FINISHED = (ProgressStatus.QUALIFIED, ProgressStatus.NOT_QUALIFIED, ProgressStatus.ABSENT)


# ---------- Setup ----------

def copy_rounds(source_job, target_job):
    for rnd in source_job.rounds.prefetch_related("questions__test_cases"):
        clone_round(rnd, target_job, rnd.order, rnd.title)


@transaction.atomic
def clone_round(rnd, job, order, title):
    """Copy a round with its questions into `job` as a fresh draft."""
    questions = list(rnd.questions.prefetch_related("test_cases"))
    rnd.pk, rnd.job, rnd.order, rnd.title, rnd.status = None, job, order, title, RoundStatus.DRAFT
    rnd.opens_at = rnd.closes_at = None
    rnd.save()
    for question in questions:
        copy_question(question, rnd, question.order)
    return rnd


def copy_question(question, rnd, order):
    cases = list(question.test_cases.all())
    question.pk, question.round, question.order = None, rnd, order
    question.save()
    TestCase.objects.bulk_create(
        TestCase(question=question, input=c.input, expected_output=c.expected_output,
                 is_sample=c.is_sample, weight=c.weight) for c in cases
    )
    return question


def renumber_rounds(job):
    """Keep round numbers 1..n after a delete or reorder."""
    rounds = list(job.rounds.order_by("order", "id"))
    for offset, rnd in enumerate(rounds):
        Round.objects.filter(pk=rnd.pk).update(order=1000 + offset)
    for index, rnd in enumerate(rounds, start=1):
        Round.objects.filter(pk=rnd.pk).update(order=index)


# ---------- Opening a round ----------

def candidates_for(rnd):
    previous = rnd.previous_round()
    if previous is None:
        return Application.objects.filter(job=rnd.job, status=ApplicationStatus.APPLIED)
    return Application.objects.filter(
        job=rnd.job, status=ApplicationStatus.IN_PROGRESS,
        progress__round=previous, progress__status=ProgressStatus.QUALIFIED,
    )


@transaction.atomic
def start_round(rnd, by):
    if rnd.status != RoundStatus.DRAFT:
        raise ValidationError({"detail": "This round has already started."})
    previous = rnd.previous_round()
    if previous and previous.status != RoundStatus.COMPLETED:
        raise ValidationError({"detail": f"Finish round {previous.order} ({previous.title}) first."})
    if rnd.is_assessment:
        if not rnd.questions.exists():
            raise ValidationError({"detail": "Add questions to this round before starting it."})
        if not rnd.opens_at or not rnd.closes_at:
            raise ValidationError({"detail": "Set when the test opens and closes."})
        if rnd.closes_at <= rnd.opens_at:
            raise ValidationError({"detail": "The test must close after it opens."})
    applications = list(candidates_for(rnd).select_related("candidate", "job__company"))
    if not applications:
        raise ValidationError({"detail": "No candidates are waiting for this round yet."})

    rnd.status = RoundStatus.OPEN
    rnd.save(update_fields=["status"])
    for application in applications:
        RoundProgress.objects.get_or_create(application=application, round=rnd)
        if application.status == ApplicationStatus.APPLIED:
            change_status(application, ApplicationStatus.IN_PROGRESS, by, round=rnd, save=False)
        application.current_round = rnd
        application.save(update_fields=["status", "current_round", "updated_at"])
        _invite(application, rnd, by)
    return len(applications)


def _invite(application, rnd, by=None):
    company = application.job.company.name
    reply_to = reply_to_for(application.job, by)
    if rnd.is_assessment:
        when = _window_text(rnd)
        body = (f"Your {rnd.title} for {application.job.title} at {company} is ready. {when} "
                f"It takes {rnd.duration_minutes} minutes. Use a laptop with a webcam, in a quiet room.")
        notify(application.candidate, "round_open", f"{rnd.title}: you're invited", body,
               f"/applications/{application.id}", action="View details", reply_to=reply_to)
    else:
        notify(application.candidate, "round_open", f"You're through to the {rnd.title}",
               f"{company} will schedule your {rnd.title.lower()} for {application.job.title} shortly.",
               f"/applications/{application.id}", reply_to=reply_to)


def clock(moment):
    """9:30 AM"""
    return timezone.localtime(moment).strftime("%I:%M %p").lstrip("0")


def day_and_time(moment):
    """Sat 3 Jan, 11:59 PM"""
    local = timezone.localtime(moment)
    return f"{local:%a} {local.day} {local:%b}, {clock(local)}"


def _window_text(rnd):
    if rnd.schedule_mode == ScheduleMode.FIXED:
        return (f"It starts at {day_and_time(rnd.opens_at)}, and you can join until {clock(rnd.last_entry_at)}. "
                f"Everyone finishes at the same time, so join early.")
    return (f"Take it any time from {day_and_time(rnd.opens_at)} and submit by {day_and_time(rnd.closes_at)}. "
            f"Start by {day_and_time(rnd.start_by_at)} to get the full time.")


# ---------- Taking an assessment ----------

def can_start(rnd, application):
    """Return None if the candidate can start now, else the reason they can't."""
    now = timezone.now()
    progress = RoundProgress.objects.filter(application=application, round=rnd).first()
    if not progress or rnd.status != RoundStatus.OPEN:
        return "This round isn't open for you."
    if progress.status in FINISHED or progress.status == ProgressStatus.COMPLETED:
        return "You've already completed this round."
    if rnd.opens_at and now < rnd.opens_at:
        return f"Opens at {timezone.localtime(rnd.opens_at):%d %b, %I:%M %p}."
    closes = rnd.closes_for(progress.extended_until)
    if closes and now >= closes:
        return "This round has closed."
    last_entry = rnd.last_entry_at
    if last_entry and not progress.extended_until and now >= rnd.entry_ends_at:
        return f"Entry closed. Late entry ended at {clock(last_entry)}."
    return None


@transaction.atomic
def start_attempt(rnd, application, consent):
    existing = Attempt.objects.filter(application=application, round=rnd).first()
    if existing:
        if existing.is_open and timezone.now() >= existing.deadline_at:
            submit_attempt(existing, timed_out=True)
        return existing
    reason = can_start(rnd, application)
    if reason:
        raise ValidationError({"detail": reason})
    if not consent:
        raise ValidationError({"detail": "Please agree to the proctoring rules to begin."})
    now = timezone.now()
    progress = RoundProgress.objects.get(application=application, round=rnd)
    deadline = rnd.attempt_deadline(now, progress.extended_until)
    ids = list(rnd.questions.values_list("id", flat=True))
    if rnd.shuffle_questions:
        random.shuffle(ids)
    attempt = Attempt.objects.create(
        application=application, round=rnd, started_at=now, deadline_at=deadline, question_order=ids,
        max_score=rnd.max_score, consent_given=True,
    )
    RoundProgress.objects.filter(application=application, round=rnd).update(status=ProgressStatus.IN_PROGRESS)
    return attempt


def save_answer(attempt, question_id, selected_options=None, code=None, language=None, marked=None):
    if not attempt.is_open:
        raise ValidationError({"detail": "This test has already been submitted."})
    if timezone.now() >= attempt.deadline_at:
        submit_attempt(attempt, timed_out=True)
        raise ValidationError({"detail": "Time is up. Your answers were submitted."})
    if question_id not in attempt.question_order:
        raise ValidationError({"detail": "That question isn't part of this test."})
    answer, _ = Answer.objects.get_or_create(attempt=attempt, question_id=question_id)
    if selected_options is not None:
        answer.selected_options = list(selected_options)
    if code is not None:
        answer.code = code
    if language is not None:
        answer.language = language
    if marked is not None:
        answer.marked = bool(marked)
    answer.visited = True
    answer.save()
    return answer


@transaction.atomic
def submit_attempt(attempt, timed_out=False, violations=False):
    attempt = Attempt.objects.select_for_update().get(pk=attempt.pk)
    if not attempt.is_open:
        return attempt
    attempt.status = AttemptStatus.TIMED_OUT if timed_out else AttemptStatus.SUBMITTED
    attempt.submitted_at = min(timezone.now(), attempt.deadline_at) if timed_out else timezone.now()
    attempt.auto_submitted = violations
    attempt.save(update_fields=["status", "submitted_at", "auto_submitted"])
    grade_attempt(attempt)
    _tell_recruiter(attempt)
    return attempt


def _tell_recruiter(attempt):
    """The recruiter who owns the job hears the moment a test comes in, with the score."""
    application = attempt.application
    owner = application.job.created_by
    if not owner:
        return
    pct = round(100 * attempt.score / attempt.max_score) if attempt.max_score else 0
    flags = attempt.flag_count
    notes = [f"Scored {pct}%"]
    if flags:
        notes.append(f"{flags} proctoring flag{'s' if flags != 1 else ''}")
    name, title = application.candidate.full_name, attempt.round.title
    if attempt.auto_submitted:
        headline = f"{name}'s {title} was submitted at the violation limit"
    elif attempt.status == AttemptStatus.TIMED_OUT:
        headline = f"{name} ran out of time on the {title}"
    else:
        headline = f"{name} finished the {title}"
    notify(owner, "attempt_submitted", headline,
           " · ".join(notes), f"/hr/applications/{application.id}", email=False)


def grade_attempt(attempt):
    questions = {q.id: q for q in Question.objects.filter(id__in=attempt.question_order).prefetch_related("test_cases")}
    answers = {a.question_id: a for a in attempt.answers.all()}
    total = Decimal(0)
    for question_id, question in questions.items():
        answer = answers.get(question_id)
        if not answer:
            continue
        answer.score = _grade(question, answer)
        answer.save(update_fields=["score", "test_results"])
        total += answer.score
    attempt.score = max(total, Decimal(0))
    attempt.max_score = sum((q.marks for q in questions.values()), Decimal(0))
    attempt.save(update_fields=["score", "max_score"])
    progress = RoundProgress.objects.get(application=attempt.application, round=attempt.round)
    progress.set_score(attempt.score, attempt.max_score)
    progress.status = ProgressStatus.COMPLETED
    progress.save()


def _grade(question, answer):
    if question.kind in PROBLEM_KINDS:
        if not answer.code.strip() or not answer.language:
            answer.test_results = []
            return Decimal(0)
        cases = list(question.test_cases.all())
        if question.kind == QuestionKind.DATABASE:
            results = run_data_against(answer.language, answer.code, question, cases)
        else:
            results = run_against(answer.language, answer.code, cases, question.time_limit_seconds)
        answer.test_results = [_public_result(r) for r in results]
        weight = sum(c.weight for c in cases) or 1
        passed = sum(r["weight"] for r in results if r["passed"])
        return (question.marks * Decimal(passed) / Decimal(weight)).quantize(Decimal("0.01"))
    if not answer.selected_options:
        return Decimal(0)
    if set(answer.selected_options) == set(question.correct_options):
        return question.marks
    return -question.negative_marks


def _public_result(result):
    return {k: result[k] for k in ("case_id", "is_sample", "weight", "passed", "status", "time_ms")} | {
        "stderr": result["stderr"][:2000] if result["is_sample"] else "",
        "stdout": result["stdout"][:2000] if result["is_sample"] else "",
    }


# ---------- Deadlines ----------

REMIND_BEFORE = timedelta(hours=24)
REMIND_NOT_BEFORE = timedelta(hours=12)  # don't remind someone who was only just invited


def send_deadline_reminders():
    """Nudge invited candidates who haven't started a test that closes within a day. Runs every few minutes."""
    now = timezone.now()
    waiting = (RoundProgress.objects.filter(
        status=ProgressStatus.INVITED, reminded_at__isnull=True, created_at__lte=now - REMIND_NOT_BEFORE,
        round__status=RoundStatus.OPEN, round__round_type__in=ASSESSMENT_TYPES,
    ).filter(Q(round__schedule_mode=ScheduleMode.WINDOW) | Q(extended_until__isnull=False))
        .select_related("application__candidate", "application__job", "round"))
    sent = 0
    for progress in waiting:
        rnd, application = progress.round, progress.application
        closes = rnd.closes_for(progress.extended_until)
        if not closes or not now < closes <= now + REMIND_BEFORE:
            continue
        if can_start(rnd, application):
            continue  # they can't start anyway, so a reminder would only mislead
        start_by = closes - timedelta(minutes=rnd.duration_minutes)
        advice = (f"so start by {day_and_time(start_by)} to get the full time" if start_by > now
                  else "so start soon to use as much of it as you can")
        notify(application.candidate, "round_reminder", f"{rnd.title}: due {day_and_time(closes)}",
               f"Your {rnd.title} for {application.job.title} closes {day_and_time(closes)}. "
               f"It takes {rnd.duration_minutes} minutes, {advice}.",
               f"/applications/{application.id}", action="Start the test")
        progress.reminded_at = now
        progress.save(update_fields=["reminded_at"])
        sent += 1
    return sent


def deadline_moved(rnd, previous_closes_at):
    """HR moved a running test's deadline: stretch open timers and tell everyone who hasn't submitted."""
    if not rnd.closes_at or rnd.closes_at == previous_closes_at:
        return
    extensions = dict(rnd.progress.values_list("application_id", "extended_until"))
    for attempt in rnd.attempts.filter(status=AttemptStatus.IN_PROGRESS):
        attempt.deadline_at = rnd.attempt_deadline(attempt.started_at, extensions.get(attempt.application_id))
        attempt.save(update_fields=["deadline_at"])
    waiting = rnd.progress.filter(status__in=[ProgressStatus.INVITED, ProgressStatus.IN_PROGRESS]).select_related(
        "application__candidate", "application__job")
    later = not previous_closes_at or rnd.closes_at > previous_closes_at
    for progress in waiting:
        application = progress.application
        if progress.extended_until and progress.extended_until >= rnd.closes_at:
            continue  # their own, later deadline still stands
        if progress.status == ProgressStatus.INVITED and progress.reminded_at and later:
            progress.reminded_at = None  # a new deadline earns a new reminder
            progress.save(update_fields=["reminded_at"])
        notify(application.candidate, "round_deadline",
               f"{rnd.title}: {'more time' if later else 'new deadline'}",
               f"The {rnd.title} for {application.job.title} now closes {day_and_time(rnd.closes_at)}.",
               f"/applications/{application.id}", action="View details", reply_to=reply_to_for(application.job))


@transaction.atomic
def extend_deadline(progress, until):
    """Give one candidate their own deadline (or take it back with `until=None`). They can start any time
    before it and get the full timer; a timer already running stretches to match."""
    rnd, application = progress.round, progress.application
    if rnd.status != RoundStatus.OPEN or not rnd.is_assessment:
        raise ValidationError({"detail": "Extensions are for tests that are running."})
    if progress.status not in (ProgressStatus.INVITED, ProgressStatus.IN_PROGRESS):
        raise ValidationError({"detail": "This candidate has already finished the test."})
    now = timezone.now()
    if until is not None:
        if until <= now:
            raise ValidationError({"until": "Pick a time that hasn't passed yet."})
        if rnd.opens_at and until <= rnd.opens_at:
            raise ValidationError({"until": "Pick a time after the test opens."})
        if rnd.schedule_mode == ScheduleMode.WINDOW and rnd.closes_at and until <= rnd.closes_at:
            raise ValidationError({"until": f"Pick a time after the test's own deadline, {day_and_time(rnd.closes_at)}."})
    progress.extended_until = until
    progress.reminded_at = None
    progress.save(update_fields=["extended_until", "reminded_at"])
    attempt = rnd.attempts.filter(application=application, status=AttemptStatus.IN_PROGRESS).first()
    if attempt:
        attempt.deadline_at = rnd.attempt_deadline(attempt.started_at, until)
        attempt.save(update_fields=["deadline_at"])
    link = f"/applications/{application.id}"
    reply_to = reply_to_for(application.job)
    if until is not None:
        notify(application.candidate, "round_deadline", f"{rnd.title}: more time",
               f"You now have until {day_and_time(until)} for the {rnd.title} for {application.job.title}. "
               f"It takes {rnd.duration_minutes} minutes once you start.", link, action="View details",
               reply_to=reply_to)
    else:
        closes = rnd.closes_at
        notify(application.candidate, "round_deadline", f"{rnd.title}: deadline update",
               f"Your extra time for the {rnd.title} has been withdrawn"
               + (f". It closes {day_and_time(closes)}." if closes else "."), link, action="View details",
               reply_to=reply_to)
    return progress


def extensions_running(rnd):
    """Candidates still within their own, later deadline: the round can't be finalised under them."""
    now = timezone.now()
    return rnd.progress.filter(
        status__in=[ProgressStatus.INVITED, ProgressStatus.IN_PROGRESS], extended_until__gt=now,
    ).filter(Q(extended_until__gt=rnd.closes_at) if rnd.closes_at else Q())


# ---------- Violations ----------

SAME_VIOLATION = timedelta(seconds=5)  # leaving the tab fires "hidden" and "blur" together: one act, one count


def violation_count(attempt):
    count, current = 0, None
    for at in attempt.events.filter(kind__in=VIOLATION_KINDS).order_by("created_at").values_list("created_at", flat=True):
        if current is None or at - current > SAME_VIOLATION:
            count += 1
            current = at
    return count


def record_event(attempt, event):
    """Count a proctoring event and, at the round's violation limit, submit the test."""
    if event.kind in FLAGGED_KINDS:
        Attempt.objects.filter(pk=attempt.pk).update(flag_count=F("flag_count") + 1)
    limit = attempt.round.violation_limit
    violations = violation_count(attempt)
    ended = False
    if limit and event.kind in VIOLATION_KINDS and violations >= limit:
        ended = not submit_attempt(attempt, violations=True).is_open
    return {"violations": violations, "limit": limit, "ended": ended}


def close_expired_attempts(rnd):
    now = timezone.now()
    for attempt in rnd.attempts.filter(status=AttemptStatus.IN_PROGRESS):
        if now >= attempt.deadline_at:
            submit_attempt(attempt, timed_out=True)


# ---------- Cutoffs ----------

def rank_round(rnd, cutoff_type=None, cutoff_value=None):
    """Score every invited candidate and mark who would qualify under the given cutoff."""
    cutoff_type = cutoff_type or rnd.cutoff_type
    cutoff_value = Decimal(str(cutoff_value if cutoff_value is not None else rnd.cutoff_value))
    rows = list(rnd.progress.select_related("application__candidate").order_by("-percentage"))
    scored = [p for p in rows if p.status in (ProgressStatus.COMPLETED, ProgressStatus.QUALIFIED,
                                               ProgressStatus.NOT_QUALIFIED) and p.percentage is not None]
    threshold = _threshold(scored, cutoff_type, cutoff_value)
    ranking = []
    for rank, p in enumerate(scored, start=1):
        ranking.append({"progress": p, "rank": rank, "qualifies": threshold is not None and p.percentage >= threshold})
    for p in rows:
        if p not in scored:
            ranking.append({"progress": p, "rank": None, "qualifies": False})
    return ranking, threshold


def _threshold(scored, cutoff_type, value):
    if not scored:
        return None
    if cutoff_type == CutoffType.SCORE:
        return value
    count = int(value) if cutoff_type == CutoffType.TOP_N else math.ceil(len(scored) * float(value) / 100)
    if count <= 0:
        return Decimal("100.01")
    # Ties at the boundary all qualify.
    return scored[min(count, len(scored)) - 1].percentage


@transaction.atomic
def finalize_round(rnd, by, cutoff_type=None, cutoff_value=None, overrides=None):
    if rnd.status != RoundStatus.OPEN:
        raise ValidationError({"detail": "Only a round in progress can be finalised."})
    if rnd.is_assessment:
        close_expired_attempts(rnd)
        if rnd.attempts.filter(status=AttemptStatus.IN_PROGRESS).exists():
            raise ValidationError({"detail": "Some candidates are still taking the test. Wait until the window closes."})
        extended = extensions_running(rnd).count()
        if extended:
            raise ValidationError({"detail": f"{extended} candidate{'s have' if extended != 1 else ' has'} extra time "
                                             f"that hasn't run out. Wait, or take the extension back."})
    elif rnd.progress.filter(status__in=[ProgressStatus.SCHEDULED, ProgressStatus.INVITED]).exists() and not overrides:
        pending = rnd.progress.filter(status__in=[ProgressStatus.SCHEDULED, ProgressStatus.INVITED]).count()
        raise ValidationError({"detail": f"{pending} candidates have no scorecard yet. Complete or mark them absent first."})

    if cutoff_type:
        rnd.cutoff_type, rnd.cutoff_value = cutoff_type, Decimal(str(cutoff_value))
    ranking, _ = rank_round(rnd)
    overrides = {int(k): bool(v) for k, v in (overrides or {}).items()}
    next_round = rnd.next_round()
    qualified = 0
    for row in ranking:
        progress = row["progress"]
        attended = progress.percentage is not None
        passes = overrides.get(progress.id, row["qualifies"]) and attended
        progress.hr_override = progress.id in overrides and overrides[progress.id] != row["qualifies"]
        progress.status = ProgressStatus.QUALIFIED if passes else (
            ProgressStatus.NOT_QUALIFIED if attended else ProgressStatus.ABSENT)
        progress.evaluated_at = timezone.now()
        progress.save()
        _advance(progress.application, rnd, next_round, passes, by)
        qualified += passes
    rnd.status = RoundStatus.COMPLETED
    rnd.save(update_fields=["status", "cutoff_type", "cutoff_value"])
    return {"qualified": qualified, "total": len(ranking)}


def _advance(application, rnd, next_round, passed, by):
    job, company = application.job, application.job.company.name
    link = f"/applications/{application.id}"
    reply_to = reply_to_for(job, by)
    if not passed:
        change_status(application, ApplicationStatus.NOT_QUALIFIED, by, f"Did not clear {rnd.title}", rnd)
        notify(application.candidate, "not_qualified", "An update on your application",
               f"Thank you for taking the {rnd.title} for {job.title} at {company}. "
               f"You didn't qualify for the next round this time.", link, reply_to=reply_to)
        return
    if next_round:
        notify(application.candidate, "qualified", f"You've qualified: {rnd.title}",
               f"Congratulations! You cleared the {rnd.title} for {job.title}. "
               f"Next up: {next_round.title}. We'll notify you when it opens.", link, reply_to=reply_to)
    else:
        change_status(application, ApplicationStatus.FINAL_REVIEW, by, "Cleared every round", rnd)
        notify(application.candidate, "qualified", "You've cleared every round",
               f"You've completed all rounds for {job.title} at {company}. The team is making its final decision.", link,
               reply_to=reply_to)

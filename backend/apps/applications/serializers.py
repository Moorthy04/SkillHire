from datetime import timedelta

from django.utils import timezone
from rest_framework import serializers

from apps.accounts.serializers import CandidateProfileSerializer
from apps.assessments.services import can_start
from apps.jobs.serializers import PublicJobSerializer

from .models import Application, ApplicationFile, ProgressStatus, RoundProgress, StatusChange

CANDIDATE_PROGRESS_LABEL = {
    ProgressStatus.INVITED: "Upcoming",
    ProgressStatus.SCHEDULED: "Scheduled",
    ProgressStatus.IN_PROGRESS: "In progress",
    ProgressStatus.COMPLETED: "Awaiting result",
    ProgressStatus.QUALIFIED: "Qualified",
    ProgressStatus.NOT_QUALIFIED: "Not qualified",
    ProgressStatus.ABSENT: "Not qualified",
}


class StatusChangeSerializer(serializers.ModelSerializer):
    changed_by = serializers.CharField(source="changed_by.full_name", default=None)
    round_title = serializers.CharField(source="round.title", default=None)

    class Meta:
        model = StatusChange
        fields = ["id", "from_status", "to_status", "round_title", "changed_by", "note", "created_at"]


def _session_payload(session, for_hr=False):
    if not session:
        return None
    now = timezone.now()
    start = session.scheduled_at
    end = start + timedelta(minutes=session.duration_minutes)
    data = {
        "id": session.id, "scheduled_at": start, "duration_minutes": session.duration_minutes,
        "status": session.status, "can_join": start - timedelta(minutes=10) <= now <= end + timedelta(minutes=30),
        "interviewer": session.interviewer.full_name if session.interviewer else None,
    }
    if for_hr:
        data.update(total_score=session.total_score, max_score=session.max_score,
                    recommendation=session.recommendation)
    return data


class CandidateRoundSerializer(serializers.Serializer):
    """One step of the pipeline, as the candidate sees it."""

    def to_representation(self, item):
        rnd, progress, attempt, session, application = item
        # An extension turns the round into this candidate's own deadline window, whatever its mode.
        extended = progress.extended_until if progress else None
        closes = rnd.closes_for(extended)
        data = {
            "id": rnd.id, "order": rnd.order, "title": rnd.title, "round_type": rnd.round_type,
            "duration_minutes": rnd.duration_minutes, "instructions": rnd.instructions,
            "schedule_mode": "window" if extended else rnd.schedule_mode, "opens_at": rnd.opens_at,
            "closes_at": closes, "extended": bool(extended),
            "last_entry_at": None if extended else rnd.last_entry_at,
            "start_by_at": closes - timedelta(minutes=rnd.duration_minutes) if extended and closes else rnd.start_by_at,
            "proctoring": rnd.proctoring, "violation_limit": rnd.violation_limit, "round_status": rnd.status,
            "status": progress.status if progress else "locked",
            "label": CANDIDATE_PROGRESS_LABEL.get(progress.status, "") if progress else "Locked",
            "attempt": {"id": attempt.id, "status": attempt.status} if attempt else None,
            "session": _session_payload(session),
            "start_blocker": None,
        }
        if progress and rnd.is_assessment and (not attempt or attempt.is_open):
            data["start_blocker"] = None if attempt and attempt.is_open else can_start(rnd, application)
        return data


class CandidateApplicationSerializer(serializers.ModelSerializer):
    job = PublicJobSerializer(read_only=True)
    status_label = serializers.CharField(source="get_status_display", read_only=True)
    current_round = serializers.SerializerMethodField()
    has_offer = serializers.SerializerMethodField()

    class Meta:
        model = Application
        fields = ["id", "job", "status", "status_label", "current_round", "has_offer", "created_at",
                  "updated_at"]

    def get_current_round(self, app):
        r = app.current_round
        return {"id": r.id, "title": r.title, "order": r.order, "round_type": r.round_type} if r else None

    def get_has_offer(self, app):
        offer = getattr(app, "offer", None)
        return bool(offer and offer.status != "draft")


class CandidateApplicationDetailSerializer(CandidateApplicationSerializer):
    rounds = serializers.SerializerMethodField()
    offer = serializers.SerializerMethodField()
    form_data = serializers.JSONField(read_only=True)

    class Meta(CandidateApplicationSerializer.Meta):
        fields = CandidateApplicationSerializer.Meta.fields + ["rounds", "offer", "form_data", "cover_note"]

    def get_rounds(self, app):
        progress = {p.round_id: p for p in app.progress.all()}
        attempts = {a.round_id: a for a in app.attempts.all()}
        sessions = {s.round_id: s for s in app.sessions.select_related("interviewer")}
        items = [(r, progress.get(r.id), attempts.get(r.id), sessions.get(r.id), app) for r in app.job.rounds.all()]
        return CandidateRoundSerializer(items, many=True).data

    def get_offer(self, app):
        offer = getattr(app, "offer", None)
        if not offer or offer.status == "draft":
            return None
        from apps.offers.serializers import CandidateOfferSerializer

        return CandidateOfferSerializer(offer, context=self.context).data


class ApplicationFileSerializer(serializers.ModelSerializer):
    class Meta:
        model = ApplicationFile
        fields = ["field_key", "file"]


class HRProgressSerializer(serializers.ModelSerializer):
    round_title = serializers.CharField(source="round.title", read_only=True)
    round_order = serializers.IntegerField(source="round.order", read_only=True)

    class Meta:
        model = RoundProgress
        fields = ["id", "round", "round_title", "round_order", "status", "score", "max_score", "percentage",
                  "hr_override", "evaluated_at"]


class HRApplicationSerializer(serializers.ModelSerializer):
    candidate = serializers.SerializerMethodField()
    progress = HRProgressSerializer(many=True, read_only=True)
    current_round_title = serializers.CharField(source="current_round.title", default=None)
    flags = serializers.SerializerMethodField()

    class Meta:
        model = Application
        fields = ["id", "status", "current_round", "current_round_title", "candidate", "progress",
                  "flags", "created_at", "updated_at"]

    def get_candidate(self, app):
        user = app.candidate
        profile = getattr(user, "candidate_profile", None)
        return {
            "id": user.id, "name": user.full_name, "email": user.email, "avatar": user.avatar.url if user.avatar else None,
            "headline": profile.headline if profile else "",
            "skills": profile.skills if profile else [], "experience_years": profile.experience_years if profile else 0,
        }

    def get_flags(self, app):
        return sum(a.flag_count for a in app.attempts.all())


class HRApplicationDetailSerializer(HRApplicationSerializer):
    profile = serializers.SerializerMethodField()
    answers = serializers.SerializerMethodField()
    files = ApplicationFileSerializer(many=True, read_only=True)
    history = StatusChangeSerializer(many=True, read_only=True)
    attempts = serializers.SerializerMethodField()
    sessions = serializers.SerializerMethodField()
    offer = serializers.SerializerMethodField()
    job = serializers.SerializerMethodField()

    class Meta(HRApplicationSerializer.Meta):
        fields = HRApplicationSerializer.Meta.fields + [
            "job", "profile", "answers", "files", "resume", "github_url", "cover_note", "history", "attempts",
            "sessions", "offer", "decided_at",
        ]

    def get_job(self, app):
        return {"id": app.job.id, "title": app.job.title, "slug": app.job.slug,
                "rounds": [{"id": r.id, "order": r.order, "title": r.title, "round_type": r.round_type,
                            "status": r.status} for r in app.job.rounds.all()]}

    def get_profile(self, app):
        profile = getattr(app.candidate, "candidate_profile", None)
        return CandidateProfileSerializer(profile, context=self.context).data if profile else None

    def get_answers(self, app):
        return [{"key": f.key, "label": f.label, "field_type": f.field_type, "value": app.form_data.get(f.key)}
                for f in app.job.form_fields.all()]

    def get_attempts(self, app):
        return [{"id": a.id, "round": a.round_id, "status": a.status, "score": a.score, "max_score": a.max_score,
                 "flag_count": a.flag_count, "submitted_at": a.submitted_at} for a in app.attempts.all()]

    def get_sessions(self, app):
        return [{**_session_payload(s, for_hr=True), "round": s.round_id, "feedback": s.feedback,
                 "scores": s.scores} for s in app.sessions.select_related("interviewer")]

    def get_offer(self, app):
        offer = getattr(app, "offer", None)
        if not offer:
            return None
        from apps.offers.serializers import OfferSerializer

        return OfferSerializer(offer, context=self.context).data

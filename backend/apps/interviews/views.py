from datetime import timedelta
from decimal import Decimal

from django.conf import settings
from django.db import transaction
from django.utils import timezone
from rest_framework import mixins, serializers, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response

from apps.applications.models import ProgressStatus, RoundProgress
from apps.assessments.models import Round, RoundStatus
from apps.core.permissions import IsCandidate, IsHR
from apps.notifications.services import notify, reply_to_for
from apps.organizations.models import CompanyMember
from apps.organizations.views import company_of

from .models import LiveSession, Recommendation, SessionStatus


class SessionSerializer(serializers.ModelSerializer):
    candidate = serializers.SerializerMethodField()
    interviewer_name = serializers.CharField(source="interviewer.full_name", default=None, read_only=True)
    round_title = serializers.CharField(source="round.title", read_only=True)
    round_type = serializers.CharField(source="round.round_type", read_only=True)
    job_title = serializers.CharField(source="round.job.title", read_only=True)
    job_id = serializers.IntegerField(source="round.job_id", read_only=True)
    ends_at = serializers.SerializerMethodField()

    class Meta:
        model = LiveSession
        fields = ["id", "application", "round", "round_title", "round_type", "job_title", "job_id", "candidate",
                  "interviewer", "interviewer_name", "scheduled_at", "ends_at", "duration_minutes", "task_brief",
                  "task_revealed", "status", "recording_consent", "scores", "total_score", "max_score",
                  "recommendation", "feedback", "created_at"]
        read_only_fields = ["task_revealed", "status", "recording_consent", "scores", "total_score", "max_score",
                            "recommendation", "feedback"]

    def get_candidate(self, s):
        user = s.application.candidate
        request = self.context.get("request")
        avatar = user.avatar.url if user.avatar else None
        if avatar and request:
            avatar = request.build_absolute_uri(avatar)
        return {"id": user.id, "name": user.full_name, "email": user.email, "avatar": avatar}

    def get_ends_at(self, s):
        return s.scheduled_at + timedelta(minutes=s.duration_minutes)

    def validate(self, data):
        company = company_of(self.context["request"].user)
        rnd = data.get("round", getattr(self.instance, "round", None))
        application = data.get("application", getattr(self.instance, "application", None))
        if rnd.job.company != company or application.job_id != rnd.job_id:
            raise serializers.ValidationError({"detail": "Candidate or round not found."})
        if not rnd.is_live:
            raise serializers.ValidationError({"round": "Only live rounds are scheduled."})
        if rnd.status != RoundStatus.OPEN:
            raise serializers.ValidationError({"round": "Start this round before scheduling sessions."})
        if not RoundProgress.objects.filter(application=application, round=rnd).exists():
            raise serializers.ValidationError({"application": "This candidate isn't in this round."})
        interviewer = data.get("interviewer")
        if interviewer and not CompanyMember.objects.filter(user=interviewer, company=company).exists():
            raise serializers.ValidationError({"interviewer": "Pick someone from your team."})
        return data


def _announce(session, rescheduled=False):
    when = timezone.localtime(session.scheduled_at)
    verb = "has moved to" if rescheduled else "is scheduled for"
    kind = "screen share and code live" if session.round.round_type == "live_practical" else "talk with the team"
    notify(session.application.candidate, "session_scheduled", f"{session.round.title} {verb} {when:%d %b, %I:%M %p}",
           f"Your {session.round.title.lower()} for {session.round.job.title} {verb} {when:%A %d %B at %I:%M %p} "
           f"({session.duration_minutes} min). You'll {kind} on a video call. Join from your application page "
           f"up to 10 minutes early.", f"/applications/{session.application_id}", action="View session",
           reply_to=reply_to_for(session.round.job, session.interviewer))
    if session.interviewer:
        notify(session.interviewer, "session_assigned", f"You're interviewing {session.application.candidate.full_name}",
               f"{session.round.title} · {session.round.job.title} · {when:%d %b, %I:%M %p}", "/hr/sessions", email=True)


class HRSessionViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin, mixins.CreateModelMixin,
                       mixins.UpdateModelMixin, viewsets.GenericViewSet):
    serializer_class = SessionSerializer
    permission_classes = [IsHR]
    filterset_fields = ["round", "status", "interviewer", "round__job"]
    ordering_fields = ["scheduled_at"]

    def get_queryset(self):
        qs = LiveSession.objects.filter(round__job__company=company_of(self.request.user)).select_related(
            "application__candidate", "interviewer", "round__job")
        if self.request.query_params.get("mine") == "1":
            qs = qs.filter(interviewer=self.request.user)
        if self.request.query_params.get("upcoming") == "1":
            qs = qs.filter(status=SessionStatus.SCHEDULED, scheduled_at__gte=timezone.now() - timedelta(hours=2))
        return qs.order_by("scheduled_at")

    @transaction.atomic
    def perform_create(self, serializer):
        data = serializer.validated_data
        if LiveSession.objects.filter(application=data["application"], round=data["round"]).exists():
            raise ValidationError({"detail": "This candidate already has a session for this round."})
        session = serializer.save()
        RoundProgress.objects.filter(application=session.application, round=session.round).update(
            status=ProgressStatus.SCHEDULED)
        _announce(session)

    def perform_update(self, serializer):
        before = serializer.instance.scheduled_at
        session = serializer.save()
        if session.scheduled_at != before:
            _announce(session, rescheduled=True)

    @action(detail=False, methods=["post"])
    @transaction.atomic
    def bulk(self, request):
        """Schedule back-to-back sessions for everyone in a round who doesn't have one yet."""
        company = company_of(request.user)
        rnd = Round.objects.filter(pk=request.data.get("round"), job__company=company).first()
        if not rnd or not rnd.is_live or rnd.status != RoundStatus.OPEN:
            raise ValidationError({"detail": "Pick a live round that has started."})
        try:
            start = serializers.DateTimeField().to_internal_value(request.data.get("start_at"))
            duration = int(request.data.get("duration_minutes", 45))
            gap = int(request.data.get("gap_minutes", 15))
        except (TypeError, ValueError, serializers.ValidationError):
            raise ValidationError({"detail": "Give a start time, duration and gap."})
        interviewer = None
        if request.data.get("interviewer"):
            member = CompanyMember.objects.filter(user_id=request.data["interviewer"], company=company).first()
            if not member:
                raise ValidationError({"interviewer": "Pick someone from your team."})
            interviewer = member.user
        waiting = RoundProgress.objects.filter(round=rnd, status=ProgressStatus.INVITED).select_related("application")
        created = []
        for index, progress in enumerate(waiting):
            session = LiveSession.objects.create(
                application=progress.application, round=rnd, interviewer=interviewer,
                scheduled_at=start + timedelta(minutes=index * (duration + gap)), duration_minutes=duration,
                task_brief=request.data.get("task_brief", ""),
            )
            progress.status = ProgressStatus.SCHEDULED
            progress.save(update_fields=["status"])
            _announce(session)
            created.append(session)
        return Response({"created": len(created)})

    @action(detail=True, methods=["post"])
    def reveal(self, request, pk=None):
        session = self.get_object()
        session.task_revealed = True
        session.save(update_fields=["task_revealed"])
        return Response(self.get_serializer(session).data)

    @action(detail=True, methods=["post"])
    def cancel(self, request, pk=None):
        session = self.get_object()
        if session.status != SessionStatus.SCHEDULED:
            raise ValidationError({"detail": "Only a scheduled session can be cancelled."})
        session.delete()
        RoundProgress.objects.filter(application=session.application, round=session.round).update(
            status=ProgressStatus.INVITED)
        notify(session.application.candidate, "session_cancelled", f"{session.round.title} cancelled",
               "Your session was cancelled. The team will share a new time soon.",
               f"/applications/{session.application_id}", reply_to=reply_to_for(session.round.job, request.user))
        return Response({"ok": True})

    @action(detail=True, methods=["post"])
    def no_show(self, request, pk=None):
        session = self.get_object()
        self._ensure_round_open(session)
        session.status = SessionStatus.NO_SHOW
        session.save(update_fields=["status"])
        RoundProgress.objects.filter(application=session.application, round=session.round).update(
            status=ProgressStatus.ABSENT, score=None, percentage=None)
        return Response(self.get_serializer(session).data)

    @action(detail=True, methods=["post"])
    def scorecard(self, request, pk=None):
        session = self.get_object()
        self._ensure_round_open(session)
        rubric = {c["name"]: Decimal(str(c["max"])) for c in session.round.rubric}
        submitted = {s.get("name"): s.get("score") for s in request.data.get("scores", [])}
        scores, errors = [], {}
        for name, maximum in rubric.items():
            try:
                value = Decimal(str(submitted.get(name)))
            except Exception:
                errors[name] = "Give a score."
                continue
            if not 0 <= value <= maximum:
                errors[name] = f"Between 0 and {maximum}."
            scores.append({"name": name, "score": float(value), "max": float(maximum)})
        recommendation = request.data.get("recommendation")
        if recommendation not in Recommendation.values:
            errors["recommendation"] = "Pick a recommendation."
        if errors:
            raise ValidationError({"scores": errors, "detail": "Complete every part of the scorecard."})
        total = sum(Decimal(str(s["score"])) for s in scores)
        maximum = sum(rubric.values())
        session.scores, session.total_score, session.max_score = scores, total, maximum
        session.recommendation, session.feedback = recommendation, request.data.get("feedback", "")
        session.status = SessionStatus.COMPLETED
        session.save()
        progress = RoundProgress.objects.get(application=session.application, round=session.round)
        progress.set_score(total, maximum)
        progress.status = ProgressStatus.COMPLETED
        progress.save()
        return Response(self.get_serializer(session).data)

    @action(detail=True)
    def room(self, request, pk=None):
        session = self.get_object()
        return Response({**self.get_serializer(session).data, "domain": settings.JITSI_DOMAIN,
                         "room_name": session.room_name, "display_name": request.user.full_name,
                         "rubric": session.round.rubric, "interviewer_guide": session.round.interviewer_guide})

    def _ensure_round_open(self, session):
        if session.round.status != RoundStatus.OPEN:
            raise ValidationError({"detail": "This round has already been finalised."})


class CandidateSessionViewSet(mixins.RetrieveModelMixin, viewsets.GenericViewSet):
    permission_classes = [IsCandidate]

    def get_queryset(self):
        return LiveSession.objects.filter(application__candidate=self.request.user).select_related(
            "round__job__company", "interviewer")

    def retrieve(self, request, *args, **kwargs):
        s = self.get_object()
        now = timezone.now()
        end = s.scheduled_at + timedelta(minutes=s.duration_minutes)
        can_join = s.status == SessionStatus.SCHEDULED and s.scheduled_at - timedelta(minutes=10) <= now <= end + timedelta(minutes=30)
        return Response({
            "id": s.id, "application": s.application_id, "status": s.status, "scheduled_at": s.scheduled_at,
            "ends_at": end, "duration_minutes": s.duration_minutes, "can_join": can_join,
            "round": {"title": s.round.title, "round_type": s.round.round_type, "instructions": s.round.instructions},
            "job_title": s.round.job.title, "company_name": s.round.job.company.name,
            "interviewer": s.interviewer.full_name if s.interviewer else None,
            "task_brief": s.task_brief if s.task_revealed else "", "task_revealed": s.task_revealed,
            "recording_consent": s.recording_consent,
            "domain": settings.JITSI_DOMAIN if can_join else None, "room_name": s.room_name if can_join else None,
            "display_name": request.user.full_name,
        })

    @action(detail=True, methods=["post"])
    def consent(self, request, pk=None):
        s = self.get_object()
        s.recording_consent = bool(request.data.get("recording_consent"))
        s.save(update_fields=["recording_consent"])
        return Response({"recording_consent": s.recording_consent})



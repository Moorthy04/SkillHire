import json
from collections import Counter
from datetime import timedelta

from django.db.models import Prefetch
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import mixins, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.assessments.models import Round
from apps.core.permissions import IsCandidate, IsHR
from apps.interviews.models import LiveSession, SessionStatus
from apps.jobs.models import Job, JobStatus
from apps.organizations.views import company_of

from . import services
from .models import Application, ApplicationStatus, RoundProgress
from .serializers import (
    CandidateApplicationDetailSerializer, CandidateApplicationSerializer, HRApplicationDetailSerializer,
    HRApplicationSerializer,
)

MAX_UPLOAD_BYTES = 10 * 1024 * 1024


def _rounds_prefetch():
    return Prefetch("job__rounds", queryset=Round.objects.order_by("order"))


class CandidateApplicationViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin, mixins.CreateModelMixin,
                                  viewsets.GenericViewSet):
    permission_classes = [IsCandidate]
    parser_classes = [JSONParser, MultiPartParser, FormParser]
    filterset_fields = ["status"]

    def get_serializer_class(self):
        return CandidateApplicationDetailSerializer if self.action == "retrieve" else CandidateApplicationSerializer

    def get_queryset(self):
        return (
            Application.objects.filter(candidate=self.request.user)
            .select_related("job__company", "current_round", "offer")
            .prefetch_related(_rounds_prefetch(), "progress", "attempts", "sessions")
        )

    def create(self, request, *args, **kwargs):
        job = get_object_or_404(Job, pk=request.data.get("job"), status=JobStatus.PUBLISHED)
        raw = request.data.get("form_data") or "{}"
        try:
            form_data = json.loads(raw) if isinstance(raw, str) else raw
        except json.JSONDecodeError:
            raise ValidationError({"form_data": "Malformed answers."})
        files = {k.removeprefix("file_"): f for k, f in request.FILES.items() if k.startswith("file_")}
        for upload in files.values():
            if upload.size > MAX_UPLOAD_BYTES:
                raise ValidationError({"detail": f"{upload.name} is larger than 10 MB."})
        application = services.submit_application(
            job, request.user, form_data, files, request.data.get("cover_note", ""), request.data.get("github_url", ""),
        )
        return Response(CandidateApplicationSerializer(application, context={"request": request}).data, status=201)

    @action(detail=True, methods=["post"])
    def withdraw(self, request, pk=None):
        application = services.withdraw(self.get_object(), request.user)
        return Response(CandidateApplicationSerializer(application, context={"request": request}).data)


class HRApplicationViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin, viewsets.GenericViewSet):
    permission_classes = [IsHR]
    filterset_fields = ["job", "status", "current_round"]
    search_fields = ["candidate__first_name", "candidate__last_name", "candidate__email"]
    ordering_fields = ["created_at", "updated_at"]

    def get_serializer_class(self):
        return HRApplicationDetailSerializer if self.action == "retrieve" else HRApplicationSerializer

    def get_queryset(self):
        return (
            Application.objects.filter(job__company=company_of(self.request.user))
            .select_related("candidate__candidate_profile", "current_round", "job", "offer")
            .prefetch_related(Prefetch("progress", queryset=RoundProgress.objects.select_related("round")),
                              "attempts", _rounds_prefetch(), "job__form_fields", "files", "history__changed_by",
                              "history__round")
        )

    @action(detail=True, methods=["post"])
    def decide(self, request, pk=None):
        application = services.decide(self.get_object(), request.data.get("decision"), request.user,
                                      request.data.get("note", ""))
        return Response(HRApplicationDetailSerializer(application, context={"request": request}).data)

    @action(detail=False)
    def pipeline(self, request):
        job = get_object_or_404(Job, pk=request.query_params.get("job"), company=company_of(request.user))
        apps = Application.objects.filter(job=job)
        statuses = Counter(apps.values_list("status", flat=True))
        rounds = []
        for rnd in job.rounds.order_by("order"):
            counts = Counter(rnd.progress.values_list("status", flat=True))
            rounds.append({"id": rnd.id, "order": rnd.order, "title": rnd.title, "round_type": rnd.round_type,
                           "status": rnd.status, "opens_at": rnd.opens_at, "closes_at": rnd.closes_at,
                           "counts": {"total": sum(counts.values()), **counts}})
        return Response({"job": {"id": job.id, "title": job.title, "status": job.status, "deadline": job.deadline},
                         "total": apps.count(), "statuses": statuses, "rounds": rounds})


class HRDashboardView(APIView):
    permission_classes = [IsHR]

    def get(self, request):
        company = company_of(request.user)
        apps = Application.objects.filter(job__company=company)
        now = timezone.now()
        week_ago = now - timedelta(days=7)
        sessions = (LiveSession.objects.filter(round__job__company=company, status=SessionStatus.SCHEDULED,
                                               scheduled_at__gte=now - timedelta(hours=1))
                    .select_related("application__candidate", "round__job", "interviewer").order_by("scheduled_at")[:6])
        recent = apps.select_related("candidate", "job").order_by("-created_at")[:6]
        daily = Counter(timezone.localtime(c).date().isoformat() for c in
                        apps.filter(created_at__gte=now - timedelta(days=13)).values_list("created_at", flat=True))
        series = [{"date": (now - timedelta(days=13 - i)).date().isoformat()} for i in range(14)]
        for point in series:
            point["count"] = daily.get(point["date"], 0)
        return Response({
            "open_jobs": company.jobs.filter(status=JobStatus.PUBLISHED).count(),
            "draft_jobs": company.jobs.filter(status=JobStatus.DRAFT).count(),
            "applicants": apps.count(),
            "applicants_this_week": apps.filter(created_at__gte=week_ago).count(),
            "in_rounds": apps.filter(status=ApplicationStatus.IN_PROGRESS).count(),
            "final_review": apps.filter(status=ApplicationStatus.FINAL_REVIEW).count(),
            "offers_sent": apps.filter(status__in=[ApplicationStatus.OFFERED, ApplicationStatus.HIRED,
                                                   ApplicationStatus.OFFER_DECLINED]).count(),
            "hired": apps.filter(status=ApplicationStatus.HIRED).count(),
            "series": series,
            "upcoming_sessions": [{
                "id": s.id, "scheduled_at": s.scheduled_at, "candidate": s.application.candidate.full_name,
                "job": s.round.job.title, "round": s.round.title, "application_id": s.application_id,
                "interviewer": s.interviewer.full_name if s.interviewer else None,
            } for s in sessions],
            "recent_applicants": [{
                "id": a.id, "candidate": a.candidate.full_name, "job": a.job.title, "job_id": a.job_id,
                "status": a.status, "created_at": a.created_at,
            } for a in recent],
        })

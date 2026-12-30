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

from . import dashboard, services
from .models import Application, ApplicationStatus, RoundProgress, StatusChange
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
        today = timezone.localdate()
        first_day = today - timedelta(days=13)
        daily = Counter(timezone.localtime(c).date() for c in
                        apps.filter(created_at__date__gte=first_day).values_list("created_at", flat=True))
        series = [{"date": day.isoformat(), "count": daily.get(day, 0)}
                  for day in (first_day + timedelta(days=i) for i in range(14))]
        return Response({
            "attention": dashboard.attention(company, request),
            "jobs": dashboard.job_boards(company, request),
            "activity": dashboard.activity(company, request, limit=8),
            "schedule": dashboard.schedule(company, request),
            "open_jobs": company.jobs.filter(status=JobStatus.PUBLISHED).count(),
            "draft_jobs": company.jobs.filter(status=JobStatus.DRAFT).count(),
            "applicants": apps.count(),
            "in_rounds": apps.filter(status=ApplicationStatus.IN_PROGRESS).count(),
            "final_review": apps.filter(status=ApplicationStatus.FINAL_REVIEW).count(),
            "offers_sent": apps.filter(status__in=[ApplicationStatus.OFFERED, ApplicationStatus.HIRED,
                                                   ApplicationStatus.OFFER_DECLINED]).count(),
            "hired": apps.filter(status=ApplicationStatus.HIRED).count(),
            "series": series,
        })


class HRProfileView(APIView):
    """A recruiter's own page: who they are, what they've done here and what's next for them."""

    permission_classes = [IsHR]

    def get(self, request):
        from apps.accounts.serializers import UserSerializer

        user = request.user
        company = company_of(user)
        membership = getattr(user, "company_membership", None)
        decisions = StatusChange.objects.filter(changed_by=user, application__job__company=company)
        interviews = LiveSession.objects.filter(interviewer=user, round__job__company=company)
        jobs = company.jobs.filter(created_by=user).order_by("-created_at")
        return Response({
            "user": UserSerializer(user, context={"request": request}).data,
            "member": {"role": membership.role if membership else None,
                       "since": membership.created_at if membership else user.date_joined},
            "company": {"id": company.id, "name": company.name, "industry": company.industry,
                        "city": company.city, "size": company.size, "website": company.website,
                        "logo": request.build_absolute_uri(company.logo.url) if company.logo else None,
                        "status": company.status, "team": company.members.count()},
            "stats": {
                "jobs_posted": jobs.exclude(status=JobStatus.DRAFT).count(),
                "candidates": Application.objects.filter(job__in=jobs).count(),
                "interviews": interviews.filter(status=SessionStatus.COMPLETED).count(),
                "decisions": decisions.filter(to_status__in=[
                    ApplicationStatus.SELECTED, ApplicationStatus.REJECTED, ApplicationStatus.ON_HOLD]).count(),
                "offers": decisions.filter(to_status=ApplicationStatus.OFFERED).values("application").distinct().count(),
                "hires": Application.objects.filter(job__in=jobs, status=ApplicationStatus.HIRED).count(),
            },
            "jobs": [{"id": j.id, "title": j.title, "status": j.status, "applicants": j.applications.count(),
                      "created_at": j.created_at} for j in jobs[:6]],
            "schedule": dashboard.schedule(company, request, interviewer=user),
            "activity": dashboard.activity(company, request, by=user, limit=10),
        })

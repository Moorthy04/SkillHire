from datetime import timedelta

from django.db.models import Count
from django.utils import timezone
from rest_framework import mixins, permissions, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.response import Response

from apps.assessments.models import PROBLEM_KINDS, Round, RoundStatus
from apps.core.activity import log
from apps.core.models import ActivityKind
from apps.core.permissions import IsHR
from apps.organizations.views import company_of

from .models import Job, JobStatus, SavedJob
from .serializers import HRJobSerializer, PublicJobDetailSerializer, PublicJobSerializer


class HRJobViewSet(viewsets.ModelViewSet):
    serializer_class = HRJobSerializer
    permission_classes = [IsHR]
    filterset_fields = ["status", "employment_type"]
    search_fields = ["title", "department", "location"]
    ordering_fields = ["created_at", "deadline", "title"]

    def get_queryset(self):
        return (
            Job.objects.filter(company=company_of(self.request.user))
            .annotate(applicant_count=Count("applications", distinct=True))
            .prefetch_related("form_fields", "rounds")
            .order_by("-created_at")
        )

    def perform_create(self, serializer):
        serializer.save(company=company_of(self.request.user), created_by=self.request.user)

    def perform_destroy(self, job):
        if job.applications.exists():
            raise ValidationError({"detail": "This job has applicants. Close it instead of deleting it."})
        job.delete()

    @action(detail=True, methods=["post"])
    def publish(self, request, pk=None):
        job = self.get_object()
        company = job.company
        if not company.is_verified:
            raise PermissionDenied("Your company must be verified by SkillHire before jobs can go live.")
        if not request.user.is_email_verified:
            raise PermissionDenied("Confirm your email address before publishing.")
        problems = publish_problems(job)
        if problems:
            raise ValidationError({"detail": problems[0], "problems": problems})
        job.status = JobStatus.PUBLISHED
        job.published_at = job.published_at or timezone.now()
        job.save(update_fields=["status", "published_at"])
        log(ActivityKind.JOB, "published", f"{request.user.full_name or request.user.email} published {job.title} ({company.name})",
            actor=request.user, target=job, link=f"/jobs/{job.slug}")
        return Response(self.get_serializer(self.get_queryset().get(pk=job.pk)).data)

    @action(detail=True, methods=["post"])
    def close(self, request, pk=None):
        job = self.get_object()
        job.status = JobStatus.CLOSED
        job.save(update_fields=["status"])
        log(ActivityKind.JOB, "closed", f"{request.user.full_name or request.user.email} closed {job.title} ({job.company.name})",
            actor=request.user, target=job)
        return Response(self.get_serializer(self.get_queryset().get(pk=job.pk)).data)

    @action(detail=True, methods=["post"])
    def duplicate(self, request, pk=None):
        from apps.assessments.services import copy_rounds

        source = self.get_object()
        clone = Job.objects.get(pk=source.pk)
        clone.pk, clone.slug, clone.status, clone.published_at = None, "", JobStatus.DRAFT, None
        clone.title = f"{source.title} (copy)"
        clone.deadline = max(source.deadline, timezone.now() + timedelta(days=30))
        clone.save()
        for field in source.form_fields.all():
            field.pk, field.job = None, clone
            field.save()
        copy_rounds(source, clone)
        return Response(self.get_serializer(self.get_queryset().get(pk=clone.pk)).data, status=201)


def publish_problems(job):
    problems = []
    rounds = list(job.rounds.prefetch_related("questions__test_cases"))
    if not rounds:
        problems.append("Add at least one round before publishing.")
    for rnd in rounds:
        if rnd.is_assessment:
            questions = list(rnd.questions.all())
            if not questions:
                problems.append(f"Round {rnd.order} ({rnd.title}) has no questions yet.")
            for q in questions:
                if q.kind in PROBLEM_KINDS and not q.test_cases.exists():
                    problems.append(f"A coding problem in round {rnd.order} has no test cases.")
                if q.kind not in PROBLEM_KINDS and not q.correct_options:
                    problems.append(f"A question in round {rnd.order} has no correct answer marked.")
    if job.deadline <= timezone.now():
        problems.append("The application deadline has passed. Pick a new one.")
    return problems


class PublicJobViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin, viewsets.GenericViewSet):
    permission_classes = [permissions.AllowAny]
    lookup_field = "slug"
    filterset_fields = ["work_mode", "employment_type", "company__slug"]
    search_fields = ["title", "company__name", "location", "department", "skills"]
    ordering_fields = ["published_at", "deadline", "salary_max"]

    def get_serializer_class(self):
        return PublicJobDetailSerializer if self.action == "retrieve" else PublicJobSerializer

    def get_queryset(self):
        qs = Job.objects.filter(status=JobStatus.PUBLISHED).select_related("company")
        if self.action == "list":
            finished = Round.objects.filter(order=1, status=RoundStatus.COMPLETED).values("job_id")
            qs = qs.filter(deadline__gt=timezone.now()).exclude(id__in=finished)
        location = self.request.query_params.get("location")
        if location:
            qs = qs.filter(location__icontains=location)
        return qs.prefetch_related("form_fields", "rounds")

    @action(detail=False, permission_classes=[permissions.IsAuthenticated])
    def saved(self, request):
        ids = SavedJob.objects.filter(user=request.user).values("job_id")
        page = self.paginate_queryset(self.get_queryset().filter(id__in=ids))
        return self.get_paginated_response(PublicJobSerializer(page, many=True, context={"request": request}).data)

    @action(detail=True, methods=["post"], permission_classes=[permissions.IsAuthenticated])
    def save(self, request, slug=None):
        job = self.get_object()
        saved, created = SavedJob.objects.get_or_create(user=request.user, job=job)
        if not created:
            saved.delete()
        return Response({"is_saved": created})

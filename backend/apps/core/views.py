from collections import Counter
from datetime import timedelta

from django.db.models import Count
from django.utils import timezone
from rest_framework import mixins, serializers, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.models import Role, User
from apps.applications.models import Application, ApplicationStatus
from apps.core.activity import log
from apps.core.models import ActivityKind, ActivityLog
from apps.core.permissions import IsSuperAdmin
from apps.jobs.models import Job, JobStatus
from apps.organizations.models import Company, VerificationStatus


class HealthView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        return Response({"ok": True})


class PublicStatsView(APIView):
    """Numbers for the landing page."""

    permission_classes = [AllowAny]

    def get(self, request):
        return Response({
            "companies": Company.objects.filter(status=VerificationStatus.VERIFIED).count(),
            "open_jobs": Job.objects.filter(status=JobStatus.PUBLISHED, deadline__gt=timezone.now()).count(),
            "hired": Application.objects.filter(status=ApplicationStatus.HIRED).count(),
        })


class AdminStatsView(APIView):
    permission_classes = [IsSuperAdmin]

    def get(self, request):
        week_ago = timezone.now() - timedelta(days=7)
        roles = dict(User.objects.values_list("role").annotate(n=Count("id")))
        first_day = timezone.localdate() - timedelta(days=13)
        daily = Counter(timezone.localtime(at).date() for at in
                        User.objects.filter(date_joined__date__gte=first_day).values_list("date_joined", flat=True))
        series = [{"date": day.isoformat(), "count": daily.get(day, 0)}
                  for day in (first_day + timedelta(days=i) for i in range(14))]
        return Response({
            "users": User.objects.count(),
            "new_users_this_week": User.objects.filter(date_joined__gte=week_ago).count(),
            "roles": roles,
            "companies": dict(Company.objects.values_list("status").annotate(n=Count("id"))),
            "jobs": dict(Job.objects.values_list("status").annotate(n=Count("id"))),
            "applications": Application.objects.count(),
            "hired": Application.objects.filter(status=ApplicationStatus.HIRED).count(),
            "series": series,
        })


class AdminUserSerializer(serializers.ModelSerializer):
    organisation = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = ["id", "email", "full_name", "avatar", "role", "is_active", "is_email_verified", "date_joined", "last_login",
                  "organisation"]

    def get_organisation(self, user):
        membership = getattr(user, "company_membership", None)
        return membership.company.name if membership else None


class AdminUserViewSet(mixins.ListModelMixin, viewsets.GenericViewSet):
    serializer_class = AdminUserSerializer
    permission_classes = [IsSuperAdmin]
    filterset_fields = ["role", "is_active"]
    search_fields = ["email", "first_name", "last_name"]
    ordering_fields = ["date_joined", "last_login"]

    def get_queryset(self):
        return User.objects.select_related(
            "company_membership__company")

    @action(detail=True, methods=["post"])
    def toggle_active(self, request, pk=None):
        user = self.get_object()
        if user == request.user:
            raise ValidationError({"detail": "You can't deactivate yourself."})
        if user.role == Role.SUPER_ADMIN:
            raise ValidationError({"detail": "Super admins can't be deactivated here."})
        user.is_active = not user.is_active
        user.save(update_fields=["is_active"])
        verb = "reactivated" if user.is_active else "deactivated"
        log(ActivityKind.ADMIN, verb, f"{request.user.full_name or request.user.email} {verb} {user.full_name or user.email}",
            actor=request.user, target=user, detail=user.email, link="/admin/users")
        return Response(self.get_serializer(user).data)


class AdminJobSerializer(serializers.ModelSerializer):
    company = serializers.CharField(source="company.name")
    applicants = serializers.IntegerField()

    class Meta:
        model = Job
        fields = ["id", "title", "slug", "company", "status", "employment_type", "deadline", "published_at", "applicants"]


class AdminJobViewSet(mixins.ListModelMixin, viewsets.GenericViewSet):
    serializer_class = AdminJobSerializer
    permission_classes = [IsSuperAdmin]
    filterset_fields = ["status", "employment_type"]
    search_fields = ["title", "company__name"]

    def get_queryset(self):
        return Job.objects.select_related("company").annotate(applicants=Count("applications")).order_by("-created_at")

    @action(detail=True, methods=["post"])
    def take_down(self, request, pk=None):
        job = self.get_object()
        job.status = JobStatus.CLOSED
        job.save(update_fields=["status"])
        log(ActivityKind.ADMIN, "took_down", f"{request.user.full_name or request.user.email} took down {job.title} ({job.company.name})",
            actor=request.user, target=job, link="/admin/jobs")
        return Response(self.get_serializer(self.get_queryset().get(pk=job.pk)).data)


class ActivityLogSerializer(serializers.ModelSerializer):
    actor_name = serializers.SerializerMethodField()
    kind_label = serializers.CharField(source="get_kind_display")

    class Meta:
        model = ActivityLog
        fields = ["id", "kind", "kind_label", "verb", "summary", "detail", "actor_name", "actor_label", "target_type",
                  "target_id", "link", "failed", "created_at"]

    def get_actor_name(self, row):
        return (row.actor.full_name or row.actor.email) if row.actor else ""


class AdminActivityViewSet(mixins.ListModelMixin, viewsets.GenericViewSet):
    """Everything worth auditing, newest first: admin actions, sign-ups, jobs, application moves, test alerts, emails."""

    serializer_class = ActivityLogSerializer
    permission_classes = [IsSuperAdmin]
    filterset_fields = ["kind", "failed"]
    search_fields = ["summary", "detail", "actor_label"]

    def get_queryset(self):
        rows = ActivityLog.objects.select_related("actor")
        since, until = self.request.query_params.get("since"), self.request.query_params.get("until")
        if since:
            rows = rows.filter(created_at__date__gte=since)
        if until:
            rows = rows.filter(created_at__date__lte=until)
        return rows

    @action(detail=False)
    def summary(self, request):
        day_ago = timezone.now() - timedelta(days=1)
        recent = ActivityLog.objects.filter(created_at__gte=day_ago)
        return Response({
            "today": dict(recent.values_list("kind").annotate(n=Count("id"))),
            "failed_emails_today": recent.filter(kind=ActivityKind.EMAIL, failed=True).count(),
            "total": ActivityLog.objects.count(),
        })

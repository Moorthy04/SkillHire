from django.db.models import Count
from rest_framework import generics, mixins, permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.response import Response

from apps.core.activity import log
from apps.core.models import ActivityKind
from apps.core.permissions import IsHR, IsSuperAdmin
from apps.notifications.services import notify_many, queue_email

from .models import Company, CompanyRole, VerificationStatus
from .serializers import (
    CompanyInviteSerializer, CompanyMemberSerializer, CompanySerializer, PublicCompanySerializer,
    VerificationDecisionSerializer,
)


def company_of(user):
    membership = getattr(user, "company_membership", None)
    if not membership:
        raise PermissionDenied("You are not part of a company.")
    return membership.company


def require_owner(user):
    if user.company_membership.role != CompanyRole.OWNER:
        raise PermissionDenied("Only the company owner can do this.")


# ---------- Company HR ----------

class MyCompanyView(generics.RetrieveUpdateAPIView):
    serializer_class = CompanySerializer
    permission_classes = [IsHR]
    parser_classes = [JSONParser, MultiPartParser, FormParser]

    def get_object(self):
        return company_of(self.request.user)

    def perform_update(self, serializer):
        require_owner(self.request.user)
        company = serializer.save()
        # A rejected company resubmits by editing its details.
        if company.status == VerificationStatus.REJECTED:
            company.status = VerificationStatus.PENDING
            company.save(update_fields=["status"])


class CompanyMemberViewSet(mixins.ListModelMixin, mixins.UpdateModelMixin, mixins.DestroyModelMixin,
                           viewsets.GenericViewSet):
    serializer_class = CompanyMemberSerializer
    permission_classes = [IsHR]
    pagination_class = None

    def get_queryset(self):
        return company_of(self.request.user).members.select_related("user").order_by("created_at")

    def perform_update(self, serializer):
        require_owner(self.request.user)
        serializer.save()

    def perform_destroy(self, member):
        require_owner(self.request.user)
        if member.user_id == self.request.user.id:
            raise PermissionDenied("You can't remove yourself.")
        member.user.is_active = False
        member.user.save(update_fields=["is_active"])
        member.delete()


class CompanyInviteViewSet(mixins.ListModelMixin, mixins.CreateModelMixin, mixins.DestroyModelMixin,
                           viewsets.GenericViewSet):
    serializer_class = CompanyInviteSerializer
    permission_classes = [IsHR]
    pagination_class = None

    def get_queryset(self):
        return company_of(self.request.user).invites.filter(accepted_at__isnull=True).order_by("-created_at")

    def get_serializer_context(self):
        return {**super().get_serializer_context(), "company": company_of(self.request.user)}

    def perform_create(self, serializer):
        require_owner(self.request.user)
        company = company_of(self.request.user)
        invite = serializer.save(company=company, invited_by=self.request.user)
        queue_email(
            invite.email, f"Join {company.name} on SkillHire",
            f"{self.request.user.full_name} invited you to hire with {company.name} on SkillHire.",
            f"/register?invite={invite.token}", "Accept invitation",
        )

    def perform_destroy(self, invite):
        require_owner(self.request.user)
        invite.delete()


# ---------- Public ----------

class PublicCompanyView(generics.RetrieveAPIView):
    serializer_class = PublicCompanySerializer
    permission_classes = [permissions.AllowAny]
    lookup_field = "slug"
    queryset = Company.objects.filter(status=VerificationStatus.VERIFIED)


# ---------- Super Admin ----------

class AdminCompanyViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin, viewsets.GenericViewSet):
    serializer_class = CompanySerializer
    permission_classes = [IsSuperAdmin]
    filterset_fields = ["status"]
    search_fields = ["name", "domain", "city"]
    ordering_fields = ["created_at", "name"]

    def get_queryset(self):
        return Company.objects.annotate(job_count=Count("jobs")).order_by("-created_at")

    @action(detail=True, methods=["post"])
    def verify(self, request, pk=None):
        company = self.get_object()
        decision = VerificationDecisionSerializer(data=request.data)
        decision.is_valid(raise_exception=True)
        status_value, reason = decision.validated_data["status"], decision.validated_data.get("reason", "")
        company.set_verification(status_value, request.user, reason)
        if status_value == VerificationStatus.VERIFIED:
            title, body = f"{company.name} is verified", "You're all set. You can now publish jobs on SkillHire."
        else:
            title, body = f"We couldn't verify {company.name}", f"Reason: {reason}\nUpdate your details to resubmit."
        verb = "verified" if status_value == VerificationStatus.VERIFIED else "rejected"
        log(ActivityKind.ADMIN, verb, f"{request.user.full_name or request.user.email} {verb} {company.name}",
            actor=request.user, target=company, detail=reason, link="/admin/companies")
        people = [m.user for m in company.members.select_related("user")]
        notify_many(people, "company_verification", title, body, "/hr/settings")
        return Response(self.get_serializer(company).data, status=status.HTTP_200_OK)

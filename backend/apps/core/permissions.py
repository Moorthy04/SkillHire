from rest_framework.permissions import BasePermission

from apps.accounts.models import Role


class _RolePermission(BasePermission):
    roles: tuple = ()

    def has_permission(self, request, view):
        user = request.user
        return bool(user and user.is_authenticated and user.role in self.roles)


class IsCandidate(_RolePermission):
    roles = (Role.CANDIDATE,)


class IsHR(_RolePermission):
    roles = (Role.HR,)


class IsSuperAdmin(_RolePermission):
    roles = (Role.SUPER_ADMIN,)


class IsVerifiedCompanyHR(BasePermission):
    """HR whose company has passed Super Admin verification."""

    message = "Your company must be verified before you can do this."

    def has_permission(self, request, view):
        user = request.user
        if not (user and user.is_authenticated and user.role == Role.HR):
            return False
        membership = getattr(user, "company_membership", None)
        return bool(membership and membership.company.is_verified)

"""Decides whether a candidate may apply to a job, and explains why not."""

from dataclasses import dataclass, field
from datetime import timedelta

from django.conf import settings
from django.utils import timezone

from apps.accounts.models import Role

from .models import Job


@dataclass
class Eligibility:
    eligible: bool = True
    reasons: list = field(default_factory=list)

    def block(self, reason):
        self.eligible = False
        self.reasons.append(reason)


def check_eligibility(job: Job, user) -> Eligibility:
    result = Eligibility()
    if not user.is_authenticated:
        result.block("Sign in to apply.")
        return result
    if user.role != Role.CANDIDATE:
        result.block("Only candidates can apply for jobs.")
        return result
    if not job.is_accepting_applications:
        result.block("This job is no longer accepting applications.")
    if not user.is_email_verified:
        result.block("Confirm your email address first.")
    profile = getattr(user, "candidate_profile", None)
    if not profile or not profile.resume:
        result.block("Upload your resume to your profile.")
    _check_cooldown(job, user, result)
    return result


def _check_cooldown(job, user, result):
    from apps.applications.models import CLOSED_NEGATIVE, Application

    since = timezone.now() - timedelta(days=settings.REAPPLY_COOLDOWN_DAYS)
    recent = (
        Application.objects.filter(candidate=user, job__company=job.company, status__in=CLOSED_NEGATIVE,
                                   updated_at__gte=since)
        .exclude(job=job).order_by("-updated_at").first()
    )
    if recent:
        until = recent.updated_at + timedelta(days=settings.REAPPLY_COOLDOWN_DAYS)
        result.block(f"You can apply to {job.company.name} again from {until:%d %b %Y}.")

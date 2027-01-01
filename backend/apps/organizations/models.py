import secrets
from datetime import timedelta

from django.conf import settings
from django.db import models
from django.utils import timezone
from django.utils.text import slugify

from apps.core.models import TimeStampedModel


class VerificationStatus(models.TextChoices):
    PENDING = "pending", "Pending review"
    VERIFIED = "verified", "Verified"
    REJECTED = "rejected", "Rejected"


def unique_slug(model, value, instance_pk=None):
    base = slugify(value)[:60] or "org"
    slug, n = base, 2
    while model.objects.filter(slug=slug).exclude(pk=instance_pk).exists():
        slug, n = f"{base}-{n}", n + 1
    return slug


class _Organization(TimeStampedModel):
    name = models.CharField(max_length=160)
    slug = models.SlugField(max_length=80, unique=True, blank=True)
    domain = models.CharField(max_length=120, help_text="Official email domain, e.g. acme.com")
    website = models.URLField(blank=True)
    logo = models.ImageField(upload_to="logos/", blank=True)
    about = models.TextField(blank=True)
    city = models.CharField(max_length=80, blank=True)
    state = models.CharField(max_length=80, blank=True)
    country = models.CharField(max_length=80, default="India")
    status = models.CharField(max_length=12, choices=VerificationStatus.choices, default=VerificationStatus.PENDING)
    rejection_reason = models.TextField(blank=True)
    verified_at = models.DateTimeField(null=True, blank=True)
    verified_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="+"
    )

    class Meta:
        abstract = True
        ordering = ["name"]

    def __str__(self):
        return self.name

    def save(self, *args, **kwargs):
        if not self.slug:
            self.slug = unique_slug(type(self), self.name, self.pk)
        self.domain = self.domain.lower().strip().removeprefix("@")
        super().save(*args, **kwargs)

    @property
    def is_verified(self):
        return self.status == VerificationStatus.VERIFIED

    def set_verification(self, status, by, reason=""):
        self.status = status
        self.verified_by = by
        self.rejection_reason = reason if status == VerificationStatus.REJECTED else ""
        self.verified_at = timezone.now() if status == VerificationStatus.VERIFIED else None
        self.save()


class Company(_Organization):
    industry = models.CharField(max_length=80, blank=True)
    size = models.CharField(max_length=20, blank=True, help_text="e.g. 51-200")
    registration_number = models.CharField(max_length=60, blank=True, help_text="CIN / GSTIN / company registration")
    hiring_email = models.EmailField(
        blank=True, help_text="Shared inbox for candidate replies, e.g. careers@acme.com. Empty: replies go to the recruiter.")

    class Meta(_Organization.Meta):
        verbose_name_plural = "companies"


class CompanyRole(models.TextChoices):
    OWNER = "owner", "Owner"
    RECRUITER = "recruiter", "Recruiter"
    INTERVIEWER = "interviewer", "Interviewer"


class CompanyMember(TimeStampedModel):
    company = models.ForeignKey(Company, on_delete=models.CASCADE, related_name="members")
    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="company_membership")
    role = models.CharField(max_length=12, choices=CompanyRole.choices, default=CompanyRole.RECRUITER)

    def __str__(self):
        return f"{self.user} @ {self.company}"


def _invite_token():
    return secrets.token_urlsafe(32)


def _invite_expiry():
    return timezone.now() + timedelta(days=7)


class CompanyInvite(TimeStampedModel):
    company = models.ForeignKey(Company, on_delete=models.CASCADE, related_name="invites")
    email = models.EmailField()
    role = models.CharField(max_length=12, choices=CompanyRole.choices, default=CompanyRole.RECRUITER)
    token = models.CharField(max_length=64, unique=True, default=_invite_token)
    invited_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="+")
    expires_at = models.DateTimeField(default=_invite_expiry)
    accepted_at = models.DateTimeField(null=True, blank=True)

    @property
    def is_open(self):
        return self.accepted_at is None and self.expires_at > timezone.now()

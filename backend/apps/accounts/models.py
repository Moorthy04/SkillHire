from urllib.parse import urlparse

from django.contrib.auth.models import AbstractBaseUser, BaseUserManager, PermissionsMixin
from django.db import models
from django.utils import timezone

from apps.core.models import TimeStampedModel


class Role(models.TextChoices):
    CANDIDATE = "candidate", "Candidate"
    HR = "hr", "Company HR"
    SUPER_ADMIN = "super_admin", "Super Admin"


class UserManager(BaseUserManager):
    use_in_migrations = True

    def _create_user(self, email, password, **extra):
        if not email:
            raise ValueError("Email is required")
        user = self.model(email=self.normalize_email(email).lower(), **extra)
        user.set_password(password)
        user.save(using=self._db)
        return user

    def create_user(self, email, password=None, **extra):
        extra.setdefault("is_staff", False)
        extra.setdefault("is_superuser", False)
        return self._create_user(email, password, **extra)

    def create_superuser(self, email, password=None, **extra):
        extra.update(is_staff=True, is_superuser=True, role=Role.SUPER_ADMIN, is_email_verified=True)
        return self._create_user(email, password, **extra)


class User(AbstractBaseUser, PermissionsMixin):
    email = models.EmailField(unique=True)
    first_name = models.CharField(max_length=80)
    last_name = models.CharField(max_length=80, blank=True)
    phone = models.CharField(max_length=20, blank=True)
    role = models.CharField(max_length=24, choices=Role.choices, default=Role.CANDIDATE)
    avatar = models.ImageField(upload_to="avatars/", blank=True)
    # Shown on a recruiter's profile; candidates keep theirs on CandidateProfile.
    title = models.CharField(max_length=120, blank=True)
    location = models.CharField(max_length=120, blank=True)
    bio = models.TextField(blank=True)
    linkedin_url = models.URLField(blank=True)
    is_email_verified = models.BooleanField(default=False)
    is_active = models.BooleanField(default=True)
    is_staff = models.BooleanField(default=False)
    date_joined = models.DateTimeField(default=timezone.now)

    objects = UserManager()

    USERNAME_FIELD = "email"
    REQUIRED_FIELDS = ["first_name"]

    class Meta:
        ordering = ["-date_joined"]

    def __str__(self):
        return self.email

    @property
    def full_name(self):
        return f"{self.first_name} {self.last_name}".strip()

    @property
    def email_domain(self):
        return self.email.rsplit("@", 1)[-1]


class CandidateProfile(TimeStampedModel):
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name="candidate_profile")
    headline = models.CharField(max_length=160, blank=True)
    location = models.CharField(max_length=120, blank=True)
    about = models.TextField(blank=True)
    skills = models.JSONField(default=list, blank=True)
    experience_years = models.DecimalField(max_digits=4, decimal_places=1, default=0)
    resume = models.FileField(upload_to="resumes/", blank=True)
    # Profile URLs on any platform (GitHub, LinkedIn, LeetCode, a personal site…), in the order the candidate chose.
    links = models.JSONField(default=list, blank=True)
    education = models.JSONField(default=list, blank=True)
    experience = models.JSONField(default=list, blank=True)
    # Awards, certifications, contests and publications: {kind, title, issuer, date, url, summary}.
    achievements = models.JSONField(default=list, blank=True)
    # Work the candidate wants seen first, LinkedIn-style: {title, url, summary}.
    featured = models.JSONField(default=list, blank=True)

    def __str__(self):
        return f"Profile of {self.user}"

    @property
    def github_url(self):
        """The candidate's GitHub link, which applications carry along."""
        return next((url for url in self.links if urlparse(url).hostname in ("github.com", "www.github.com")), "")

    @property
    def completion(self):
        """Percentage of the profile a recruiter would expect to see filled in."""
        checks = [
            bool(self.headline), bool(self.location), bool(self.skills), bool(self.resume),
            bool(self.links), bool(self.education),
            bool(self.user.phone),
        ]
        return round(100 * sum(checks) / len(checks))

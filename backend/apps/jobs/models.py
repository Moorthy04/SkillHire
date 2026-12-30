from django.conf import settings
from django.db import models
from django.utils import timezone

from apps.core.models import TimeStampedModel
from apps.organizations.models import Company, unique_slug


class JobStatus(models.TextChoices):
    DRAFT = "draft", "Draft"
    PUBLISHED = "published", "Published"
    CLOSED = "closed", "Closed"


class WorkMode(models.TextChoices):
    ONSITE = "onsite", "On-site"
    REMOTE = "remote", "Remote"
    HYBRID = "hybrid", "Hybrid"


class EmploymentType(models.TextChoices):
    FULL_TIME = "full_time", "Full-time"
    INTERNSHIP = "internship", "Internship"
    CONTRACT = "contract", "Contract"
    PART_TIME = "part_time", "Part-time"


class SalaryPeriod(models.TextChoices):
    YEARLY = "yearly", "per year"
    MONTHLY = "monthly", "per month"


class Job(TimeStampedModel):
    company = models.ForeignKey(Company, on_delete=models.CASCADE, related_name="jobs")
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, on_delete=models.SET_NULL, related_name="+")
    title = models.CharField(max_length=160)
    slug = models.SlugField(max_length=80, unique=True, blank=True)
    department = models.CharField(max_length=80, blank=True)
    description = models.TextField()
    responsibilities = models.TextField(blank=True)
    location = models.CharField(max_length=120, blank=True)
    work_mode = models.CharField(max_length=10, choices=WorkMode.choices, default=WorkMode.ONSITE)
    employment_type = models.CharField(max_length=12, choices=EmploymentType.choices, default=EmploymentType.FULL_TIME)
    openings = models.PositiveIntegerField(default=1)

    experience_min = models.DecimalField(max_digits=4, decimal_places=1, default=0)
    experience_max = models.DecimalField(max_digits=4, decimal_places=1, null=True, blank=True)
    skills = models.JSONField(default=list, blank=True)

    salary_min = models.DecimalField(max_digits=12, decimal_places=2, null=True, blank=True)
    salary_max = models.DecimalField(max_digits=12, decimal_places=2, null=True, blank=True)
    salary_currency = models.CharField(max_length=3, default="INR")
    salary_period = models.CharField(max_length=8, choices=SalaryPeriod.choices, default=SalaryPeriod.YEARLY)
    show_salary = models.BooleanField(default=True)

    deadline = models.DateTimeField()
    status = models.CharField(max_length=10, choices=JobStatus.choices, default=JobStatus.DRAFT)
    published_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-published_at", "-created_at"]

    def __str__(self):
        return f"{self.title} — {self.company}"

    def save(self, *args, **kwargs):
        if not self.slug:
            self.slug = unique_slug(Job, f"{self.company.name} {self.title}", self.pk)
        super().save(*args, **kwargs)

    @property
    def is_accepting_applications(self):
        if self.status != JobStatus.PUBLISHED or self.deadline <= timezone.now():
            return False
        # Once the first round is over, a new applicant could never catch up.
        first = min(self.rounds.all(), key=lambda r: r.order, default=None)
        return not (first and first.status == "completed")



class FieldType(models.TextChoices):
    TEXT = "text", "Short text"
    TEXTAREA = "textarea", "Long text"
    NUMBER = "number", "Number"
    EMAIL = "email", "Email"
    PHONE = "phone", "Phone"
    URL = "url", "Link"
    DATE = "date", "Date"
    SELECT = "select", "Single choice"
    MULTISELECT = "multiselect", "Multiple choice"
    CHECKBOX = "checkbox", "Yes / No"
    FILE = "file", "File upload"


class ApplicationField(models.Model):
    """One question on a job's custom application form."""

    job = models.ForeignKey(Job, on_delete=models.CASCADE, related_name="form_fields")
    key = models.SlugField(max_length=60)
    label = models.CharField(max_length=160)
    field_type = models.CharField(max_length=12, choices=FieldType.choices, default=FieldType.TEXT)
    required = models.BooleanField(default=True)
    options = models.JSONField(default=list, blank=True)
    help_text = models.CharField(max_length=200, blank=True)
    order = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ["order", "id"]
        unique_together = [("job", "key")]

    def __str__(self):
        return self.label


class SavedJob(TimeStampedModel):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="saved_jobs")
    job = models.ForeignKey(Job, on_delete=models.CASCADE, related_name="+")

    class Meta:
        unique_together = [("user", "job")]

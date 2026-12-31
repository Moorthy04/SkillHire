from django.conf import settings
from django.db import models

from apps.core.models import TimeStampedModel
from apps.jobs.models import Job


class ApplicationStatus(models.TextChoices):
    APPLIED = "applied", "Applied"
    IN_PROGRESS = "in_progress", "In rounds"
    FINAL_REVIEW = "final_review", "Final review"
    SELECTED = "selected", "Selected"
    ON_HOLD = "on_hold", "On hold"
    REJECTED = "rejected", "Not selected"
    NOT_QUALIFIED = "not_qualified", "Not qualified"
    OFFERED = "offered", "Offer sent"
    HIRED = "hired", "Offer accepted"
    OFFER_DECLINED = "offer_declined", "Offer declined"
    WITHDRAWN = "withdrawn", "Withdrawn"


ACTIVE_STATUSES = (
    ApplicationStatus.APPLIED, ApplicationStatus.IN_PROGRESS, ApplicationStatus.FINAL_REVIEW,
    ApplicationStatus.SELECTED, ApplicationStatus.ON_HOLD, ApplicationStatus.OFFERED,
)
CLOSED_NEGATIVE = (ApplicationStatus.REJECTED, ApplicationStatus.NOT_QUALIFIED)


class Application(TimeStampedModel):
    job = models.ForeignKey(Job, on_delete=models.CASCADE, related_name="applications")
    candidate = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="applications")
    status = models.CharField(max_length=16, choices=ApplicationStatus.choices, default=ApplicationStatus.APPLIED)
    current_round = models.ForeignKey(
        "assessments.Round", null=True, blank=True, on_delete=models.SET_NULL, related_name="+"
    )
    form_data = models.JSONField(default=dict, blank=True)
    resume = models.FileField(upload_to="applications/resumes/", blank=True)
    github_url = models.URLField(blank=True)
    cover_note = models.TextField(blank=True)
    decided_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at"]
        unique_together = [("job", "candidate")]

    def __str__(self):
        return f"{self.candidate} → {self.job}"


class ApplicationFile(models.Model):
    application = models.ForeignKey(Application, on_delete=models.CASCADE, related_name="files")
    field_key = models.SlugField(max_length=60)
    file = models.FileField(upload_to="applications/files/")


class ProgressStatus(models.TextChoices):
    INVITED = "invited", "Invited"
    SCHEDULED = "scheduled", "Scheduled"
    IN_PROGRESS = "in_progress", "In progress"
    COMPLETED = "completed", "Completed — awaiting result"
    ABSENT = "absent", "Did not attend"
    QUALIFIED = "qualified", "Qualified"
    NOT_QUALIFIED = "not_qualified", "Not qualified"


class RoundProgress(TimeStampedModel):
    """Where one application stands in one round."""

    application = models.ForeignKey(Application, on_delete=models.CASCADE, related_name="progress")
    round = models.ForeignKey("assessments.Round", on_delete=models.CASCADE, related_name="progress")
    status = models.CharField(max_length=14, choices=ProgressStatus.choices, default=ProgressStatus.INVITED)
    score = models.DecimalField(max_digits=8, decimal_places=2, null=True, blank=True)
    max_score = models.DecimalField(max_digits=8, decimal_places=2, null=True, blank=True)
    percentage = models.DecimalField(max_digits=6, decimal_places=2, null=True, blank=True)
    evaluated_at = models.DateTimeField(null=True, blank=True)
    hr_override = models.BooleanField(default=False)
    note = models.TextField(blank=True)
    reminded_at = models.DateTimeField(null=True, blank=True, help_text="When the deadline reminder went out")
    extended_until = models.DateTimeField(null=True, blank=True, help_text="This candidate's own test deadline")

    class Meta:
        unique_together = [("application", "round")]
        ordering = ["round__order"]

    def set_score(self, score, max_score):
        self.score = score
        self.max_score = max_score
        self.percentage = round(100 * score / max_score, 2) if max_score else 0


class StatusChange(models.Model):
    """Audit trail: who moved an application, when and why."""

    application = models.ForeignKey(Application, on_delete=models.CASCADE, related_name="history")
    from_status = models.CharField(max_length=16, blank=True)
    to_status = models.CharField(max_length=16)
    round = models.ForeignKey("assessments.Round", null=True, blank=True, on_delete=models.SET_NULL, related_name="+")
    changed_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="+")
    note = models.CharField(max_length=300, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]

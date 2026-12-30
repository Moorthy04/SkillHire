import secrets

from django.conf import settings
from django.db import models

from apps.core.models import TimeStampedModel


class SessionStatus(models.TextChoices):
    SCHEDULED = "scheduled", "Scheduled"
    COMPLETED = "completed", "Completed"
    NO_SHOW = "no_show", "No-show"
    CANCELLED = "cancelled", "Cancelled"


class Recommendation(models.TextChoices):
    STRONG_YES = "strong_yes", "Strong yes"
    YES = "yes", "Yes"
    NO = "no", "No"
    STRONG_NO = "strong_no", "Strong no"


def _room_name():
    return f"skillhire-{secrets.token_hex(8)}"


class LiveSession(TimeStampedModel):
    """A live practical (screen share) or one-on-one interview, held on a video call."""

    application = models.ForeignKey("applications.Application", on_delete=models.CASCADE, related_name="sessions")
    round = models.ForeignKey("assessments.Round", on_delete=models.CASCADE, related_name="sessions")
    interviewer = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="interviews"
    )
    scheduled_at = models.DateTimeField()
    duration_minutes = models.PositiveIntegerField(default=45)
    room_name = models.CharField(max_length=60, unique=True, default=_room_name)
    task_brief = models.TextField(blank=True, help_text="Revealed to the candidate when the session starts")
    task_revealed = models.BooleanField(default=False)
    status = models.CharField(max_length=10, choices=SessionStatus.choices, default=SessionStatus.SCHEDULED)
    recording_consent = models.BooleanField(default=False)
    scores = models.JSONField(default=list, blank=True, help_text='[{"name": ..., "score": ..., "max": ...}]')
    total_score = models.DecimalField(max_digits=8, decimal_places=2, null=True, blank=True)
    max_score = models.DecimalField(max_digits=8, decimal_places=2, null=True, blank=True)
    recommendation = models.CharField(max_length=10, choices=Recommendation.choices, blank=True)
    feedback = models.TextField(blank=True)

    class Meta:
        ordering = ["scheduled_at"]
        unique_together = [("application", "round")]

from django.db import models


class TimeStampedModel(models.Model):
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        abstract = True


class ActivityKind(models.TextChoices):
    ADMIN = "admin", "Admin action"
    ACCOUNT = "account", "Account"
    COMPANY = "company", "Company"
    JOB = "job", "Job"
    APPLICATION = "application", "Application"
    PROCTORING = "proctoring", "Test alert"
    EMAIL = "email", "Email"


class ActivityLog(models.Model):
    """One line in the admin's Activity page: who did what, to what, and when.

    Rows are written by `apps.core.activity.log`, from views (admin actions, publishing a job), from signals (sign-ups,
    new companies, application moves, test alerts) and from the email task. Nothing here is ever edited.
    """

    kind = models.CharField(max_length=16, choices=ActivityKind.choices, db_index=True)
    verb = models.CharField(max_length=40)
    summary = models.CharField(max_length=300)
    detail = models.TextField(blank=True)
    actor = models.ForeignKey("accounts.User", null=True, blank=True, on_delete=models.SET_NULL, related_name="+")
    actor_label = models.CharField(max_length=200, blank=True)
    target_type = models.CharField(max_length=40, blank=True)
    target_id = models.PositiveBigIntegerField(null=True, blank=True)
    link = models.CharField(max_length=300, blank=True)
    failed = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        ordering = ["-created_at", "-id"]

    def __str__(self):
        return self.summary

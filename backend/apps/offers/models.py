from django.db import models

from apps.core.models import TimeStampedModel
from apps.organizations.models import Company

DEFAULT_TEMPLATE = """Dear {{candidate_name}},

We are delighted to offer you the position of {{job_title}} at {{company_name}}.

Your annual compensation (CTC) will be {{ctc}}. Your work location will be {{location}}, and we would like you to join us on {{joining_date}}.

This offer follows your performance across our selection process, and we are confident you will make a valuable contribution to the team.

Please confirm your acceptance by {{respond_by}} through your SkillHire dashboard. This offer lapses if it is not accepted by that date.

We look forward to welcoming you.

Warm regards,
{{signatory_name}}
{{signatory_title}}
{{company_name}}"""

PLACEHOLDERS = [
    "candidate_name", "job_title", "company_name", "ctc", "location", "joining_date", "respond_by",
    "signatory_name", "signatory_title",
]


class OfferTemplate(TimeStampedModel):
    company = models.ForeignKey(Company, on_delete=models.CASCADE, related_name="offer_templates")
    name = models.CharField(max_length=120)
    body = models.TextField(default=DEFAULT_TEMPLATE)
    is_default = models.BooleanField(default=False)

    class Meta:
        ordering = ["-is_default", "name"]

    def __str__(self):
        return self.name


class OfferStatus(models.TextChoices):
    DRAFT = "draft", "Draft"
    SENT = "sent", "Sent"
    ACCEPTED = "accepted", "Accepted"
    DECLINED = "declined", "Declined"
    EXPIRED = "expired", "Expired"
    WITHDRAWN = "withdrawn", "Withdrawn"


class Offer(TimeStampedModel):
    application = models.OneToOneField("applications.Application", on_delete=models.CASCADE, related_name="offer")
    template = models.ForeignKey(OfferTemplate, null=True, blank=True, on_delete=models.SET_NULL, related_name="+")
    ctc = models.DecimalField(max_digits=12, decimal_places=2)
    currency = models.CharField(max_length=3, default="INR")
    joining_date = models.DateField()
    location = models.CharField(max_length=120, blank=True)
    respond_by = models.DateField()
    signatory_name = models.CharField(max_length=120)
    signatory_title = models.CharField(max_length=120, default="Head of Talent")
    body = models.TextField(help_text="Letter text with placeholders filled in")
    pdf = models.FileField(upload_to="offers/", blank=True)
    status = models.CharField(max_length=10, choices=OfferStatus.choices, default=OfferStatus.DRAFT)
    sent_at = models.DateTimeField(null=True, blank=True)
    responded_at = models.DateTimeField(null=True, blank=True)
    decline_reason = models.TextField(blank=True)

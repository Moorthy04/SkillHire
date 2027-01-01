from django.utils import timezone
from rest_framework import serializers

from apps.applications.models import ApplicationStatus
from apps.organizations.views import company_of

from .models import PLACEHOLDERS, Offer, OfferTemplate


class OfferTemplateSerializer(serializers.ModelSerializer):
    placeholders = serializers.SerializerMethodField()

    class Meta:
        model = OfferTemplate
        fields = ["id", "name", "body", "is_default", "placeholders", "updated_at"]

    def get_placeholders(self, _):
        return PLACEHOLDERS


class OfferSerializer(serializers.ModelSerializer):
    candidate = serializers.CharField(source="application.candidate.full_name", read_only=True)
    candidate_email = serializers.CharField(source="application.candidate.email", read_only=True)
    candidate_avatar = serializers.ImageField(source="application.candidate.avatar", read_only=True)
    job_title = serializers.CharField(source="application.job.title", read_only=True)
    job_id = serializers.IntegerField(source="application.job_id", read_only=True)

    class Meta:
        model = Offer
        fields = ["id", "application", "candidate", "candidate_email", "candidate_avatar", "job_title", "job_id", "template", "ctc",
                  "currency", "joining_date", "location", "respond_by", "signatory_name", "signatory_title", "body",
                  "pdf", "status", "sent_at", "responded_at", "decline_reason", "created_at"]
        read_only_fields = ["pdf", "status", "sent_at", "responded_at", "decline_reason"]
        extra_kwargs = {"body": {"required": False}}

    def validate_application(self, application):
        if application.job.company != company_of(self.context["request"].user):
            raise serializers.ValidationError("Application not found.")
        if not self.instance and application.status != ApplicationStatus.SELECTED:
            raise serializers.ValidationError("Only selected candidates can receive an offer.")
        if not self.instance and Offer.objects.filter(application=application).exists():
            raise serializers.ValidationError("This candidate already has an offer.")
        return application

    def validate_template(self, template):
        if template and template.company != company_of(self.context["request"].user):
            raise serializers.ValidationError("Template not found.")
        return template

    def validate(self, data):
        if self.instance and self.instance.status != "draft":
            raise serializers.ValidationError({"detail": "A sent offer can't be edited. Withdraw it first."})
        respond_by = data.get("respond_by", getattr(self.instance, "respond_by", None))
        joining = data.get("joining_date", getattr(self.instance, "joining_date", None))
        if respond_by and respond_by < timezone.localdate():
            raise serializers.ValidationError({"respond_by": "Pick a date from today onwards."})
        if respond_by and joining and joining < respond_by:
            raise serializers.ValidationError({"joining_date": "Joining should be after the response deadline."})
        if data.get("ctc") is not None and data["ctc"] <= 0:
            raise serializers.ValidationError({"ctc": "Enter the compensation."})
        return data


class CandidateOfferSerializer(serializers.ModelSerializer):
    company_name = serializers.CharField(source="application.job.company.name", read_only=True)
    company_logo = serializers.ImageField(source="application.job.company.logo", read_only=True)
    job_title = serializers.CharField(source="application.job.title", read_only=True)

    class Meta:
        model = Offer
        fields = ["id", "company_name", "company_logo", "job_title", "ctc", "currency", "joining_date", "location", "respond_by",
                  "body", "pdf", "status", "sent_at", "responded_at", "decline_reason"]

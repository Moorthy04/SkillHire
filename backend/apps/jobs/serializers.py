from django.db import transaction
from django.utils import timezone
from django.utils.text import slugify
from rest_framework import serializers

from apps.organizations.serializers import PublicCompanySerializer

from .eligibility import check_eligibility
from .models import ApplicationField, Job, SavedJob


class ApplicationFieldSerializer(serializers.ModelSerializer):
    key = serializers.SlugField(required=False, allow_blank=True)

    class Meta:
        model = ApplicationField
        fields = ["id", "key", "label", "field_type", "required", "options", "help_text", "order"]


class RoundSummarySerializer(serializers.Serializer):
    id = serializers.IntegerField()
    order = serializers.IntegerField()
    title = serializers.CharField()
    round_type = serializers.CharField()
    duration_minutes = serializers.IntegerField()
    status = serializers.CharField()


class HRJobSerializer(serializers.ModelSerializer):
    form_fields = ApplicationFieldSerializer(many=True, required=False)
    rounds = RoundSummarySerializer(many=True, read_only=True)
    applicant_count = serializers.IntegerField(read_only=True, default=0)

    class Meta:
        model = Job
        fields = [
            "id", "title", "slug", "department", "description", "responsibilities", "location", "work_mode",
            "employment_type", "openings", "experience_min", "experience_max", "skills", "salary_min",
            "salary_max", "salary_currency", "salary_period", "show_salary", "deadline", "status",
            "published_at", "created_at", "updated_at", "form_fields", "rounds", "applicant_count",
        ]
        read_only_fields = ["slug", "status", "published_at", "created_at", "updated_at"]

    def validate(self, data):
        smin, smax = data.get("salary_min"), data.get("salary_max")
        if smin and smax and smin > smax:
            raise serializers.ValidationError({"salary_max": "Maximum salary must be at least the minimum."})
        emin, emax = data.get("experience_min"), data.get("experience_max")
        if emin is not None and emax is not None and emin > emax:
            raise serializers.ValidationError({"experience_max": "Must be at least the minimum experience."})
        deadline = data.get("deadline")
        if deadline and deadline <= timezone.now() and (not self.instance or self.instance.deadline != deadline):
            raise serializers.ValidationError({"deadline": "Pick a date in the future."})
        return data

    @transaction.atomic
    def create(self, data):
        fields = data.pop("form_fields", [])
        job = Job.objects.create(**data)
        self._save_fields(job, fields)
        return job

    @transaction.atomic
    def update(self, job, data):
        fields = data.pop("form_fields", None)
        job = super().update(job, data)
        if fields is not None:
            self._save_fields(job, fields)
        return job

    def _save_fields(self, job, fields):
        job.form_fields.all().delete()
        used = set()
        for index, field in enumerate(fields):
            key = field.get("key") or slugify(field["label"])[:50] or f"field-{index}"
            base, n = key, 2
            while key in used:
                key, n = f"{base}-{n}", n + 1
            used.add(key)
            ApplicationField.objects.create(job=job, **{**field, "key": key, "order": index})


class PublicJobSerializer(serializers.ModelSerializer):
    company = PublicCompanySerializer(read_only=True)
    is_saved = serializers.SerializerMethodField()
    has_applied = serializers.SerializerMethodField()
    salary_min = serializers.SerializerMethodField()
    salary_max = serializers.SerializerMethodField()

    class Meta:
        model = Job
        fields = [
            "id", "title", "slug", "department", "company", "location", "work_mode", "employment_type",
            "openings", "experience_min", "experience_max", "skills", "salary_min", "salary_max",
            "salary_currency", "salary_period", "show_salary", "deadline", "published_at",
            "is_saved", "has_applied",
        ]

    def _user(self):
        request = self.context.get("request")
        return request.user if request and request.user.is_authenticated else None

    def get_is_saved(self, job):
        user = self._user()
        return bool(user) and SavedJob.objects.filter(user=user, job=job).exists()

    def get_has_applied(self, job):
        user = self._user()
        return bool(user) and job.applications.filter(candidate=user).exists()

    def get_salary_min(self, job):
        return job.salary_min if job.show_salary else None

    def get_salary_max(self, job):
        return job.salary_max if job.show_salary else None


class PublicJobDetailSerializer(PublicJobSerializer):
    form_fields = ApplicationFieldSerializer(many=True, read_only=True)
    rounds = RoundSummarySerializer(many=True, read_only=True)
    accepting_applications = serializers.BooleanField(source="is_accepting_applications", read_only=True)
    eligibility = serializers.SerializerMethodField()
    application_id = serializers.SerializerMethodField()

    class Meta(PublicJobSerializer.Meta):
        fields = PublicJobSerializer.Meta.fields + [
            "description", "responsibilities", "form_fields", "rounds", "accepting_applications", "eligibility",
            "application_id",
        ]

    def get_eligibility(self, job):
        request = self.context["request"]
        result = check_eligibility(job, request.user)
        return {"eligible": result.eligible, "reasons": result.reasons}

    def get_application_id(self, job):
        user = self._user()
        application = job.applications.filter(candidate=user).first() if user else None
        return application.id if application else None

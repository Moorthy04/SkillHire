from django.conf import settings
from django.contrib.auth import password_validation
from django.db import transaction
from rest_framework import serializers
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer
from rest_framework_simplejwt.tokens import RefreshToken

from apps.organizations.models import Company, CompanyInvite, CompanyMember, CompanyRole

from .models import CandidateProfile, Role, User


def tokens_for(user):
    refresh = RefreshToken.for_user(user)
    return {"refresh": str(refresh), "access": str(refresh.access_token)}


class OrgSummarySerializer(serializers.Serializer):
    id = serializers.IntegerField()
    name = serializers.CharField()
    slug = serializers.CharField()
    status = serializers.CharField()
    logo = serializers.ImageField()


class UserSerializer(serializers.ModelSerializer):
    full_name = serializers.CharField(read_only=True)
    company = serializers.SerializerMethodField()
    profile_completion = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = [
            "id", "email", "first_name", "last_name", "full_name", "phone", "role", "avatar", "title", "location",
            "bio", "linkedin_url", "is_email_verified", "date_joined", "company", "profile_completion",
        ]
        read_only_fields = ["id", "email", "role", "is_email_verified", "date_joined"]

    def get_company(self, user):
        membership = getattr(user, "company_membership", None)
        if not membership:
            return None
        data = OrgSummarySerializer(membership.company, context=self.context).data
        return {**data, "member_role": membership.role}

    def get_profile_completion(self, user):
        profile = getattr(user, "candidate_profile", None)
        return profile.completion if profile else None


class CompanyInputSerializer(serializers.Serializer):
    name = serializers.CharField(max_length=160)
    website = serializers.URLField(required=False, allow_blank=True)
    industry = serializers.CharField(max_length=80, required=False, allow_blank=True)
    size = serializers.CharField(max_length=20, required=False, allow_blank=True)
    registration_number = serializers.CharField(max_length=60, required=False, allow_blank=True)
    city = serializers.CharField(max_length=80, required=False, allow_blank=True)


class RegisterSerializer(serializers.Serializer):
    role = serializers.ChoiceField(choices=[Role.CANDIDATE, Role.HR])
    first_name = serializers.CharField(max_length=80)
    last_name = serializers.CharField(max_length=80, required=False, allow_blank=True)
    email = serializers.EmailField()
    phone = serializers.CharField(max_length=20, required=False, allow_blank=True)
    password = serializers.CharField(write_only=True)
    company = CompanyInputSerializer(required=False)
    invite_token = serializers.CharField(required=False, allow_blank=True)

    def validate_email(self, value):
        value = value.lower()
        if User.objects.filter(email=value).exists():
            raise serializers.ValidationError("An account with this email already exists.")
        return value

    def validate(self, data):
        password_validation.validate_password(data["password"], User(email=data["email"], first_name=data["first_name"]))
        role, domain = data["role"], data["email"].rsplit("@", 1)[-1]
        if role == Role.HR:
            self._validate_hr(data, domain)
        return data

    def _validate_hr(self, data, domain):
        token = data.get("invite_token")
        if token:
            invite = CompanyInvite.objects.filter(token=token).select_related("company").first()
            if not invite or not invite.is_open:
                raise serializers.ValidationError({"invite_token": "This invitation has expired or was already used."})
            if invite.email.lower() != data["email"]:
                raise serializers.ValidationError({"email": "Use the email address the invitation was sent to."})
            data["invite"] = invite
            return
        if domain in settings.FREE_EMAIL_DOMAINS:
            raise serializers.ValidationError({"email": "Use your official company email, not a personal address."})
        if not data.get("company"):
            raise serializers.ValidationError({"company": "Tell us about your company."})
        if Company.objects.filter(domain=domain).exists():
            raise serializers.ValidationError(
                {"email": "Your company is already on SkillHire. Ask your company admin to invite you."}
            )

    @transaction.atomic
    def create(self, data):
        role = data["role"]
        user = User.objects.create_user(
            email=data["email"], password=data["password"], first_name=data["first_name"],
            last_name=data.get("last_name", ""), phone=data.get("phone", ""), role=role,
        )
        domain = user.email_domain
        if role == Role.CANDIDATE:
            CandidateProfile.objects.create(user=user)
        elif role == Role.HR and data.get("invite"):
            invite = data["invite"]
            CompanyMember.objects.create(company=invite.company, user=user, role=invite.role)
            invite.accepted_at = user.date_joined
            invite.save(update_fields=["accepted_at"])
            # The invite email proves the address, so no separate verification is needed.
            user.is_email_verified = True
            user.save(update_fields=["is_email_verified"])
        elif role == Role.HR:
            company = Company.objects.create(domain=domain, **data["company"])
            CompanyMember.objects.create(company=company, user=user, role=CompanyRole.OWNER)
        return user


class LoginSerializer(TokenObtainPairSerializer):
    def validate(self, attrs):
        attrs["email"] = attrs.get("email", "").lower()
        data = super().validate(attrs)
        data["user"] = UserSerializer(self.user, context=self.context).data
        return data


class ChangePasswordSerializer(serializers.Serializer):
    current_password = serializers.CharField()
    new_password = serializers.CharField()

    def validate_current_password(self, value):
        if not self.context["request"].user.check_password(value):
            raise serializers.ValidationError("Your current password is incorrect.")
        return value

    def validate_new_password(self, value):
        password_validation.validate_password(value, self.context["request"].user)
        return value


class PasswordResetConfirmSerializer(serializers.Serializer):
    uid = serializers.CharField()
    token = serializers.CharField()
    password = serializers.CharField()


def web_url(value):
    """Accepts "github.com/riya" as well as a full address; always stores an https URL."""
    value = value.strip()
    if value and "://" not in value:
        value = f"https://{value}"
    return serializers.URLField(max_length=500).run_validation(value) if value else ""


class AchievementSerializer(serializers.Serializer):
    KINDS = ["award", "certification", "competition", "publication", "other"]

    kind = serializers.ChoiceField(choices=KINDS, default="award")
    title = serializers.CharField(max_length=160)
    issuer = serializers.CharField(max_length=160, required=False, allow_blank=True, default="")
    date = serializers.RegexField(r"^(\d{4}(-\d{2})?)?$", required=False, allow_blank=True, default="")
    url = serializers.CharField(max_length=500, required=False, allow_blank=True, default="")
    summary = serializers.CharField(max_length=1000, required=False, allow_blank=True, default="")

    def validate_url(self, value):
        return web_url(value)

    def validate(self, attrs):
        # PATCH is partial, which skips field defaults; every stored item still has every key.
        return {"kind": "award", "issuer": "", "date": "", "url": "", "summary": "", **attrs}


class FeaturedSerializer(serializers.Serializer):
    title = serializers.CharField(max_length=120)
    url = serializers.CharField(max_length=500)
    summary = serializers.CharField(max_length=300, required=False, allow_blank=True, default="")

    def validate_url(self, value):
        url = web_url(value)
        if not url:
            raise serializers.ValidationError("Add the link.")
        return url

    def validate(self, attrs):
        return {"summary": "", **attrs}


class CandidateProfileSerializer(serializers.ModelSerializer):
    user = UserSerializer(read_only=True)
    first_name = serializers.CharField(write_only=True, required=False)
    last_name = serializers.CharField(write_only=True, required=False, allow_blank=True)
    phone = serializers.CharField(write_only=True, required=False, allow_blank=True)
    links = serializers.ListField(child=serializers.CharField(max_length=500, allow_blank=True), max_length=12, required=False)
    achievements = AchievementSerializer(many=True, required=False, max_length=30)
    featured = FeaturedSerializer(many=True, required=False, max_length=8)
    github_url = serializers.CharField(read_only=True)
    completion = serializers.IntegerField(read_only=True)

    class Meta:
        model = CandidateProfile
        fields = [
            "user", "first_name", "last_name", "phone", "headline", "location", "about", "skills",
            "experience_years", "resume", "links", "github_url", "education", "experience", "achievements",
            "featured", "completion",
        ]

    def validate_links(self, values):
        urls = []
        for value in values:
            try:
                url = web_url(value)
            except serializers.ValidationError:
                raise serializers.ValidationError(f"“{value}” isn't a web address.")
            if url and url.rstrip("/").lower() not in [u.rstrip("/").lower() for u in urls]:
                urls.append(url)
        return urls

    def update(self, profile, data):
        user_fields = {k: data.pop(k) for k in ("first_name", "last_name", "phone") if k in data}
        if user_fields:
            for key, value in user_fields.items():
                setattr(profile.user, key, value)
            profile.user.save(update_fields=list(user_fields))
        # JSON lists validated by nested serializers; DRF won't write nested data itself.
        for key in ("achievements", "featured"):
            if key in data:
                setattr(profile, key, [dict(item) for item in data.pop(key)])
        return super().update(profile, data)

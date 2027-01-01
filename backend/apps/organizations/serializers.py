from rest_framework import serializers

from apps.accounts.models import User

from .models import Company, CompanyInvite, CompanyMember


class CompanySerializer(serializers.ModelSerializer):
    member_count = serializers.IntegerField(source="members.count", read_only=True)

    class Meta:
        model = Company
        fields = [
            "id", "name", "slug", "domain", "website", "logo", "about", "industry", "size",
            "registration_number", "hiring_email", "city", "state", "country", "status", "rejection_reason",
            "verified_at", "member_count", "created_at",
        ]
        read_only_fields = ["slug", "domain", "status", "rejection_reason", "verified_at", "created_at"]

    def validate_hiring_email(self, value):
        value = value.strip().lower()
        domain = (self.instance.domain if self.instance else "").lower()
        host = value.rpartition("@")[2]
        if value and domain and host != domain and not host.endswith(f".{domain}"):
            raise serializers.ValidationError(f"Use an address at {domain}, like careers@{domain}.")
        return value


class PublicCompanySerializer(serializers.ModelSerializer):
    class Meta:
        model = Company
        fields = ["id", "name", "slug", "website", "logo", "about", "industry", "size", "city", "country"]


class MemberUserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ["id", "email", "first_name", "last_name", "full_name", "avatar"]


class CompanyMemberSerializer(serializers.ModelSerializer):
    user = MemberUserSerializer(read_only=True)

    class Meta:
        model = CompanyMember
        fields = ["id", "user", "role", "created_at"]


class CompanyInviteSerializer(serializers.ModelSerializer):
    is_open = serializers.BooleanField(read_only=True)

    class Meta:
        model = CompanyInvite
        fields = ["id", "email", "role", "expires_at", "accepted_at", "is_open", "created_at"]
        read_only_fields = ["expires_at", "accepted_at", "created_at"]

    def validate_email(self, value):
        value = value.lower()
        company = self.context["company"]
        if User.objects.filter(email=value).exists():
            raise serializers.ValidationError("This person already has a SkillHire account.")
        if company.invites.filter(email=value, accepted_at__isnull=True).exists():
            raise serializers.ValidationError("An invitation is already pending for this email.")
        return value


class VerificationDecisionSerializer(serializers.Serializer):
    status = serializers.ChoiceField(choices=["verified", "rejected"])
    reason = serializers.CharField(required=False, allow_blank=True)

    def validate(self, data):
        if data["status"] == "rejected" and not data.get("reason"):
            raise serializers.ValidationError({"reason": "Give a reason so they know what to fix."})
        return data

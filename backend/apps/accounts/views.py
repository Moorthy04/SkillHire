from django.contrib.auth.tokens import default_token_generator
from django.core import signing
from django.utils.encoding import force_bytes, force_str
from django.utils.http import urlsafe_base64_decode, urlsafe_base64_encode
from rest_framework import generics, permissions, status
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.response import Response
from rest_framework.throttling import AnonRateThrottle
from rest_framework.views import APIView
from rest_framework_simplejwt.views import TokenObtainPairView

from apps.core.permissions import IsCandidate
from apps.notifications.tasks import send_email
from apps.organizations.models import CompanyInvite

from .models import CandidateProfile, User
from .serializers import (
    CandidateProfileSerializer, ChangePasswordSerializer, LoginSerializer, PasswordResetConfirmSerializer,
    RegisterSerializer, UserSerializer, tokens_for,
)

VERIFY_SALT = "skillhire.verify-email"
VERIFY_MAX_AGE = 60 * 60 * 48


def send_verification_email(user):
    token = signing.dumps({"uid": user.pk, "email": user.email}, salt=VERIFY_SALT)
    send_email.delay(
        user.email,
        "Confirm your email address",
        f"Hi {user.first_name}, confirm your email to finish setting up your SkillHire account.",
        f"/verify-email?token={token}",
        "Confirm email",
    )


class AuthThrottle(AnonRateThrottle):
    rate = "20/min"


class RegisterView(generics.CreateAPIView):
    serializer_class = RegisterSerializer
    permission_classes = [permissions.AllowAny]
    throttle_classes = [AuthThrottle]

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        if not user.is_email_verified:
            send_verification_email(user)
        payload = {**tokens_for(user), "user": UserSerializer(user, context={"request": request}).data}
        return Response(payload, status=status.HTTP_201_CREATED)


class LoginView(TokenObtainPairView):
    serializer_class = LoginSerializer
    throttle_classes = [AuthThrottle]


class VerifyEmailView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        try:
            data = signing.loads(request.data.get("token", ""), salt=VERIFY_SALT, max_age=VERIFY_MAX_AGE)
        except signing.BadSignature:
            return Response({"detail": "This link is invalid or has expired."}, status=400)
        user = User.objects.filter(pk=data["uid"], email=data["email"]).first()
        if not user:
            return Response({"detail": "This link is invalid or has expired."}, status=400)
        user.is_email_verified = True
        user.save(update_fields=["is_email_verified"])
        return Response({"detail": "Email confirmed."})


class ResendVerificationView(APIView):
    def post(self, request):
        if request.user.is_email_verified:
            return Response({"detail": "Your email is already confirmed."})
        send_verification_email(request.user)
        return Response({"detail": "We've sent a new confirmation link."})


class MeView(generics.RetrieveUpdateAPIView):
    serializer_class = UserSerializer
    parser_classes = [JSONParser, MultiPartParser, FormParser]

    def get_object(self):
        return self.request.user


class ChangePasswordView(APIView):
    def post(self, request):
        serializer = ChangePasswordSerializer(data=request.data, context={"request": request})
        serializer.is_valid(raise_exception=True)
        request.user.set_password(serializer.validated_data["new_password"])
        request.user.save()
        return Response({"detail": "Password updated."})


class PasswordResetRequestView(APIView):
    permission_classes = [permissions.AllowAny]
    throttle_classes = [AuthThrottle]

    def post(self, request):
        user = User.objects.filter(email=request.data.get("email", "").lower(), is_active=True).first()
        if user:
            uid = urlsafe_base64_encode(force_bytes(user.pk))
            token = default_token_generator.make_token(user)
            send_email.delay(
                user.email, "Reset your password",
                "Someone asked to reset your SkillHire password. If it was you, choose a new one below. "
                "If not, you can ignore this email.",
                f"/reset-password?uid={uid}&token={token}", "Choose a new password",
            )
        # Same answer either way, so the form can't be used to discover accounts.
        return Response({"detail": "If that email has an account, a reset link is on its way."})


class PasswordResetConfirmView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        serializer = PasswordResetConfirmSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        try:
            user = User.objects.get(pk=force_str(urlsafe_base64_decode(data["uid"])))
        except (User.DoesNotExist, ValueError, TypeError):
            user = None
        if not user or not default_token_generator.check_token(user, data["token"]):
            return Response({"detail": "This reset link is invalid or has expired."}, status=400)
        from django.contrib.auth import password_validation

        password_validation.validate_password(data["password"], user)
        user.set_password(data["password"])
        user.save()
        return Response({"detail": "Password reset. You can sign in now."})


class InviteInfoView(APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request, token):
        invite = CompanyInvite.objects.filter(token=token).select_related("company").first()
        if not invite or not invite.is_open:
            return Response({"detail": "This invitation has expired or was already used."}, status=404)
        return Response({"email": invite.email, "company": invite.company.name, "role": invite.role})


class CandidateProfileView(generics.RetrieveUpdateAPIView):
    serializer_class = CandidateProfileSerializer
    permission_classes = [IsCandidate]
    parser_classes = [JSONParser, MultiPartParser, FormParser]

    def get_object(self):
        profile, _ = CandidateProfile.objects.select_related("user").get_or_create(user=self.request.user)
        return profile

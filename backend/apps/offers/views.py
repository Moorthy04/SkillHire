from datetime import date

from django.db import transaction
from django.utils import timezone
from rest_framework import mixins, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response

from apps.applications.models import ApplicationStatus
from apps.applications.services import change_status
from apps.core.permissions import IsCandidate, IsHR
from apps.notifications.services import notify, notify_many, reply_to_for
from apps.organizations.views import company_of

from .letters import build_pdf, render_body
from .models import DEFAULT_TEMPLATE, Offer, OfferStatus, OfferTemplate
from .serializers import CandidateOfferSerializer, OfferSerializer, OfferTemplateSerializer


def expire_stale_offers(queryset):
    today = timezone.localdate()
    for offer in queryset.filter(status=OfferStatus.SENT, respond_by__lt=today).select_related("application"):
        offer.status = OfferStatus.EXPIRED
        offer.save(update_fields=["status"])
        change_status(offer.application, ApplicationStatus.OFFER_DECLINED, note="Offer expired")


class OfferTemplateViewSet(viewsets.ModelViewSet):
    serializer_class = OfferTemplateSerializer
    permission_classes = [IsHR]
    pagination_class = None

    def get_queryset(self):
        company = company_of(self.request.user)
        if not company.offer_templates.exists():
            OfferTemplate.objects.create(company=company, name="Standard offer", body=DEFAULT_TEMPLATE, is_default=True)
        return company.offer_templates.all()

    def perform_create(self, serializer):
        template = serializer.save(company=company_of(self.request.user))
        self._single_default(template)

    def perform_update(self, serializer):
        self._single_default(serializer.save())

    def _single_default(self, template):
        if template.is_default:
            template.company.offer_templates.exclude(pk=template.pk).update(is_default=False)


class HROfferViewSet(viewsets.ModelViewSet):
    serializer_class = OfferSerializer
    permission_classes = [IsHR]
    filterset_fields = ["status", "application__job"]
    http_method_names = ["get", "post", "patch", "head", "options"]

    def get_queryset(self):
        qs = Offer.objects.filter(application__job__company=company_of(self.request.user)).select_related(
            "application__candidate", "application__job__company")
        expire_stale_offers(qs)
        return qs.order_by("-created_at")

    def perform_create(self, serializer):
        offer = serializer.save(body="")
        template = offer.template or offer.application.job.company.offer_templates.filter(is_default=True).first()
        offer.body = render_body(self.request.data.get("body") or (template.body if template else DEFAULT_TEMPLATE), offer)
        offer.save(update_fields=["body"])

    def perform_update(self, serializer):
        offer = serializer.save()
        if "body" not in self.request.data and offer.template:
            offer.body = render_body(offer.template.body, offer)
        else:
            offer.body = render_body(offer.body, offer)
        offer.save(update_fields=["body"])

    @action(detail=False, methods=["post"])
    def preview(self, request):
        """Fill a template with sample values so HR can see the letter before saving."""
        template_body = request.data.get("body") or DEFAULT_TEMPLATE
        sample = Offer(ctc=request.data.get("ctc") or 0, currency=request.data.get("currency", "INR"),
                       joining_date=timezone.localdate(), respond_by=timezone.localdate(),
                       signatory_name=request.data.get("signatory_name", request.user.full_name),
                       signatory_title=request.data.get("signatory_title", "Head of Talent"),
                       location=request.data.get("location", ""))
        application_id = request.data.get("application")
        if application_id:
            from apps.applications.models import Application

            sample.application = Application.objects.get(pk=application_id, job__company=company_of(request.user))
            for key in ("joining_date", "respond_by"):
                if request.data.get(key):
                    setattr(sample, key, date.fromisoformat(request.data[key][:10]))
            return Response({"body": render_body(template_body, sample)})
        return Response({"body": template_body})

    @action(detail=True, methods=["post"])
    @transaction.atomic
    def send(self, request, pk=None):
        offer = self.get_object()
        if offer.status != OfferStatus.DRAFT:
            raise ValidationError({"detail": "This offer was already sent."})
        if offer.application.status != ApplicationStatus.SELECTED:
            raise ValidationError({"detail": "The candidate must be selected to receive an offer."})
        build_pdf(offer)
        offer.status, offer.sent_at = OfferStatus.SENT, timezone.now()
        offer.save()
        change_status(offer.application, ApplicationStatus.OFFERED, request.user, "Offer letter sent")
        job = offer.application.job
        notify(offer.application.candidate, "offer", f"Your offer from {job.company.name} 🎉",
               f"Congratulations! {job.company.name} has offered you the role of {job.title}. "
               f"Review and respond by {offer.respond_by:%d %B %Y}.", f"/offers/{offer.id}", action="View offer",
               reply_to=reply_to_for(job, request.user))
        return Response(self.get_serializer(offer).data)

    @action(detail=True, methods=["post"])
    @transaction.atomic
    def withdraw(self, request, pk=None):
        offer = self.get_object()
        if offer.status not in (OfferStatus.DRAFT, OfferStatus.SENT):
            raise ValidationError({"detail": "This offer can no longer be withdrawn."})
        if offer.status == OfferStatus.SENT:
            change_status(offer.application, ApplicationStatus.SELECTED, request.user, "Offer withdrawn")
            notify(offer.application.candidate, "offer_withdrawn", "Your offer was withdrawn",
                   f"{offer.application.job.company.name} withdrew the offer for {offer.application.job.title}.",
                   f"/applications/{offer.application_id}",
                   reply_to=reply_to_for(offer.application.job, request.user))
        offer.delete()
        return Response({"ok": True})


class CandidateOfferViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin, viewsets.GenericViewSet):
    serializer_class = CandidateOfferSerializer
    permission_classes = [IsCandidate]
    pagination_class = None

    def get_queryset(self):
        qs = Offer.objects.filter(application__candidate=self.request.user).exclude(
            status__in=[OfferStatus.DRAFT, OfferStatus.WITHDRAWN]).select_related("application__job__company")
        expire_stale_offers(qs)
        return qs.order_by("-sent_at")

    @transaction.atomic
    def _respond(self, request, accepted):
        offer = self.get_object()
        if offer.status != OfferStatus.SENT:
            raise ValidationError({"detail": "This offer is no longer open."})
        offer.status = OfferStatus.ACCEPTED if accepted else OfferStatus.DECLINED
        offer.responded_at = timezone.now()
        offer.decline_reason = "" if accepted else request.data.get("reason", "")
        offer.save()
        application = offer.application
        change_status(application, ApplicationStatus.HIRED if accepted else ApplicationStatus.OFFER_DECLINED,
                      request.user, offer.decline_reason)
        job = application.job
        hr = [m.user for m in job.company.members.select_related("user")]
        verb = "accepted" if accepted else "declined"
        notify_many(hr, f"offer_{verb}", f"{application.candidate.full_name} {verb} your offer",
                    f"{job.title}. {offer.decline_reason}".strip(), f"/hr/applications/{application.id}")
        return Response(self.get_serializer(offer).data)

    @action(detail=True, methods=["post"])
    def accept(self, request, pk=None):
        return self._respond(request, True)

    @action(detail=True, methods=["post"])
    def decline(self, request, pk=None):
        return self._respond(request, False)

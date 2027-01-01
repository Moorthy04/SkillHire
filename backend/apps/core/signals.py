"""Activity log lines for things that happen in many places: sign-ups, new companies, application moves, test alerts."""

from django.db.models.signals import post_save
from django.dispatch import receiver

from apps.accounts.models import User
from apps.applications.models import ApplicationStatus, StatusChange
from apps.assessments.models import ProctorEvent, ProctorEventKind
from apps.core.activity import log
from apps.core.models import ActivityKind
from apps.organizations.models import Company

STATUS_LABELS = dict(ApplicationStatus.choices)


@receiver(post_save, sender=User)
def user_joined(sender, instance, created, raw=False, **kwargs):
    if created and not raw:
        log(ActivityKind.ACCOUNT, "joined", f"{instance.full_name or instance.email} signed up as {instance.get_role_display()}",
            actor=instance, target=instance, detail=instance.email)


@receiver(post_save, sender=Company)
def company_registered(sender, instance, created, raw=False, **kwargs):
    if created and not raw:
        log(ActivityKind.COMPANY, "registered", f"{instance.name} registered a company account",
            target=instance, detail=instance.domain or "", link="/admin/companies")


@receiver(post_save, sender=StatusChange)
def application_moved(sender, instance, created, raw=False, **kwargs):
    if not created or raw:
        return
    application = instance.application
    person = application.candidate.full_name or application.candidate.email
    job = application.job
    new = STATUS_LABELS.get(instance.to_status, instance.to_status)
    summary = f"{person} · {job.title} ({job.company.name}): {new}"
    if instance.from_status:
        summary = f"{person} · {job.title} ({job.company.name}): {STATUS_LABELS.get(instance.from_status, instance.from_status)} → {new}"
    log(ActivityKind.APPLICATION, instance.to_status, summary, actor=instance.changed_by, target=application,
        detail=instance.note)


@receiver(post_save, sender=ProctorEvent)
def test_alert(sender, instance, created, raw=False, **kwargs):
    if not created or raw or instance.kind == ProctorEventKind.SNAPSHOT:
        return
    attempt = instance.attempt
    application = attempt.application
    person = application.candidate.full_name or application.candidate.email
    log(ActivityKind.PROCTORING, instance.kind,
        f"{person} · {attempt.round.title}: {instance.get_kind_display()}",
        actor=application.candidate, target=attempt, detail=instance.detail)

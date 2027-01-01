from django.db import transaction
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from apps.jobs.eligibility import check_eligibility
from apps.jobs.models import FieldType
from apps.notifications.services import notify, notify_many, reply_to_for

from .models import CLOSED_NEGATIVE, Application, ApplicationFile, ApplicationStatus, StatusChange

CANDIDATE_MESSAGES = {
    ApplicationStatus.SELECTED: ("You've been selected!", "{company} has selected you for {job}. Your offer letter is on its way."),
    ApplicationStatus.REJECTED: ("An update on your application", "{company} has decided not to move forward with your application for {job}. Thank you for your time and effort."),
    ApplicationStatus.ON_HOLD: ("Your application is on hold", "{company} has put your application for {job} on hold. They'll be in touch."),
}


def change_status(application, to_status, by=None, note="", round=None, save=True):
    if application.status == to_status:
        return
    StatusChange.objects.create(
        application=application, from_status=application.status, to_status=to_status, round=round,
        changed_by=by, note=note[:300],
    )
    application.status = to_status
    if save:
        application.save(update_fields=["status", "updated_at"])


def _validate_answers(job, data, files):
    answers, errors = {}, {}
    for field in job.form_fields.all():
        if field.field_type == FieldType.FILE:
            if field.required and field.key not in files:
                errors[field.key] = ["Please attach a file."]
            continue
        value = data.get(field.key)
        empty = value in (None, "", [], False) if field.field_type != FieldType.CHECKBOX else value is None
        if field.required and empty:
            errors[field.key] = ["This is required."]
            continue
        if field.field_type == FieldType.SELECT and value and field.options and value not in field.options:
            errors[field.key] = ["Pick one of the listed options."]
        if field.field_type == FieldType.MULTISELECT and value:
            if not isinstance(value, list) or any(v not in field.options for v in value):
                errors[field.key] = ["Pick from the listed options."]
        if field.field_type == FieldType.NUMBER and value not in (None, ""):
            try:
                float(value)
            except (TypeError, ValueError):
                errors[field.key] = ["Enter a number."]
        answers[field.key] = value
    if errors:
        raise ValidationError({"form_data": errors})
    return answers


@transaction.atomic
def submit_application(job, user, form_data, files, cover_note="", github_url=""):
    from apps.assessments.models import RoundStatus
    from apps.applications.models import ProgressStatus, RoundProgress

    eligibility = check_eligibility(job, user)
    if not eligibility.eligible:
        raise ValidationError({"detail": eligibility.reasons[0], "reasons": eligibility.reasons})
    if Application.objects.filter(job=job, candidate=user).exists():
        raise ValidationError({"detail": "You've already applied to this job."})
    answers = _validate_answers(job, form_data, files)
    profile = user.candidate_profile
    application = Application.objects.create(
        job=job, candidate=user, form_data=answers, cover_note=cover_note,
        github_url=github_url or profile.github_url,
    )
    if profile.resume:
        application.resume.save(profile.resume.name.rsplit("/", 1)[-1], profile.resume.file, save=True)
    for key, upload in files.items():
        ApplicationFile.objects.create(application=application, field_key=key, file=upload)
    StatusChange.objects.create(application=application, to_status=ApplicationStatus.APPLIED, changed_by=user)

    # Late applicants join round 1 directly if it is already running.
    first = job.rounds.order_by("order").first()
    if first and first.status == RoundStatus.OPEN:
        RoundProgress.objects.create(application=application, round=first, status=ProgressStatus.INVITED)
        application.status, application.current_round = ApplicationStatus.IN_PROGRESS, first
        application.save(update_fields=["status", "current_round"])

    notify(user, "applied", f"Application sent to {job.company.name}",
           f"You applied for {job.title}. We'll let you know as soon as the first round opens.",
           f"/applications/{application.id}", reply_to=reply_to_for(job))
    hr_users = [m.user for m in job.company.members.select_related("user")]
    notify_many(hr_users, "new_applicant", f"New applicant for {job.title}",
                f"{user.full_name} just applied.", f"/hr/jobs/{job.id}/pipeline", email=False)
    return application


@transaction.atomic
def decide(application, decision, by, note=""):
    allowed = {ApplicationStatus.FINAL_REVIEW, ApplicationStatus.ON_HOLD, ApplicationStatus.SELECTED}
    if application.status not in allowed:
        raise ValidationError({"detail": "Only candidates who cleared every round can get a final decision."})
    if decision not in CANDIDATE_MESSAGES:
        raise ValidationError({"decision": "Choose selected, rejected or on hold."})
    change_status(application, decision, by, note)
    application.decided_at = timezone.now()
    application.save(update_fields=["decided_at"])
    title, body = CANDIDATE_MESSAGES[decision]
    job = application.job
    notify(application.candidate, f"decision_{decision}", title,
           body.format(company=job.company.name, job=job.title), f"/applications/{application.id}",
           reply_to=reply_to_for(job, by))
    return application


def withdraw(application, by):
    closed = (ApplicationStatus.HIRED, ApplicationStatus.WITHDRAWN, ApplicationStatus.OFFER_DECLINED, *CLOSED_NEGATIVE)
    if application.status in closed:
        raise ValidationError({"detail": "This application is already closed."})
    change_status(application, ApplicationStatus.WITHDRAWN, by, "Withdrawn by candidate")
    return application

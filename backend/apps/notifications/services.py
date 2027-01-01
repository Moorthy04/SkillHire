import logging
from email.utils import formataddr

from django.conf import settings

from apps.core.activity import log
from apps.core.models import ActivityKind

from .models import Notification
from .tasks import send_email

logger = logging.getLogger(__name__)


def notify(user, kind, title, body="", link="", email=True, action="", reply_to=None):
    """Create an in-app notification and, unless told not to, email it too."""
    notification = Notification.objects.create(user=user, kind=kind, title=title, body=body, link=link)
    if email:
        queue_email(user.email, title, body, link, action, reply_to)
    return notification


def queue_email(to, title, body="", link="", action="", reply_to=None):
    """Send an email in the background. A mail outage must not undo the action that sent it, so errors stop here."""
    try:
        send_email.delay(to, title, body, link, action, reply_to)
    except Exception as error:  # noqa: BLE001
        # Inline, send_email has already logged the failure; with a worker, the queue itself was unreachable.
        logger.warning("Email to %s not sent: %s", to, error)
        if not settings.CELERY_TASK_ALWAYS_EAGER:
            log(ActivityKind.EMAIL, "failed", f"Email to {to} could not be queued: {title}",
                detail=f"{type(error).__name__}: {error}", failed=True)


def notify_many(users, kind, title, body="", link="", email=True, action="", reply_to=None):
    for user in users:
        notify(user, kind, title, body, link, email, action, reply_to)


def reply_to_for(job, person=None):
    """Where a candidate's reply to an email about `job` should land.

    Emails always come from SkillHire's own address; only Reply-To changes. It is the company's hiring inbox when
    one is set, otherwise the recruiter who acted, otherwise whoever posted the job. Only members of the job's
    company qualify, so a reply never reaches an admin or another candidate. An empty list keeps no-reply.
    """
    company = job.company
    if company.hiring_email:
        return [formataddr((company.name, company.hiring_email))]
    for user in (person, job.created_by):
        membership = getattr(user, "company_membership", None) if user else None
        if membership and membership.company_id == company.id:
            return [formataddr((user.full_name, user.email))]
    return []

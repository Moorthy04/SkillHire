from email.utils import formataddr

from .models import Notification
from .tasks import send_email


def notify(user, kind, title, body="", link="", email=True, action="", reply_to=None):
    """Create an in-app notification and, unless told not to, email it too."""
    notification = Notification.objects.create(user=user, kind=kind, title=title, body=body, link=link)
    if email:
        send_email.delay(user.email, title, body, link, action, reply_to)
    return notification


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

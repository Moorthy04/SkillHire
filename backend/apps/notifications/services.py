from .models import Notification
from .tasks import send_email


def notify(user, kind, title, body="", link="", email=True, action=""):
    """Create an in-app notification and, unless told not to, email it too."""
    notification = Notification.objects.create(user=user, kind=kind, title=title, body=body, link=link)
    if email:
        send_email.delay(user.email, title, body, link, action)
    return notification


def notify_many(users, kind, title, body="", link="", email=True, action=""):
    for user in users:
        notify(user, kind, title, body, link, email, action)

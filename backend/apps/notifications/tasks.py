from celery import shared_task
from django.conf import settings
from django.core.mail import EmailMultiAlternatives
from django.template.loader import render_to_string


@shared_task(autoretry_for=(Exception,), retry_backoff=True, max_retries=3)
def send_email(to, title, body, link="", action="", reply_to=None):
    url = f"{settings.FRONTEND_URL}{link}" if link else ""
    html = render_to_string("emails/notification.html", {"title": title, "body": body, "url": url, "action": action})
    text = f"{title}\n\n{body}\n\n{url}".strip()
    message = EmailMultiAlternatives(subject=title, body=text, from_email=settings.DEFAULT_FROM_EMAIL, to=[to],
                                     reply_to=reply_to or None)
    message.attach_alternative(html, "text/html")
    message.send()

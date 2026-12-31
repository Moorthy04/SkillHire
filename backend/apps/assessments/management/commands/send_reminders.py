from django.core.management.base import BaseCommand

from apps.assessments.services import send_deadline_reminders


class Command(BaseCommand):
    help = "Remind candidates who haven't started a test that closes within a day. Run every few minutes."

    def handle(self, *args, **options):
        self.stdout.write(f"Sent {send_deadline_reminders()} reminder(s).")

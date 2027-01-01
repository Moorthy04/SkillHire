"""The admin's Activity page: what gets written to the log, and who can read it."""

from django.core import mail
from django.core.cache import cache
from django.test import TestCase
from rest_framework.test import APIClient

from apps.accounts.models import User
from apps.core.models import ActivityLog
from apps.notifications.tasks import send_email
from apps.organizations.models import Company

PASSWORD = "Str0ng!Passw0rd"


def signed_in(email):
    client = APIClient()
    response = client.post("/api/auth/login/", {"email": email, "password": PASSWORD}, format="json")
    client.credentials(HTTP_AUTHORIZATION=f"Bearer {response.data['access']}")
    return client


class ActivityLogTest(TestCase):
    def setUp(self):
        self.admin = User.objects.create_superuser("admin@skillhire.dev", PASSWORD, first_name="Asha")
        self.client = signed_in(self.admin.email)

    def tearDown(self):
        cache.clear()  # sign-ins here count toward the login rate limit other test files share

    def kinds(self):
        return list(ActivityLog.objects.values_list("kind", "verb"))

    def test_sign_ups_and_admin_actions_are_logged(self):
        user = User.objects.create_user("c@example.com", PASSWORD, first_name="Cara")
        company = Company.objects.create(name="Acme Labs", domain="acme.com")
        self.client.post(f"/api/admin/companies/{company.pk}/verify/", {"status": "rejected", "reason": "No website"},
                         format="json")
        self.client.post(f"/api/admin/users/{user.pk}/toggle_active/")

        self.assertIn(("account", "joined"), self.kinds())
        self.assertIn(("company", "registered"), self.kinds())
        rejected = ActivityLog.objects.get(verb="rejected")
        self.assertEqual((rejected.kind, rejected.actor, rejected.detail), ("admin", self.admin, "No website"))
        self.assertIn("Asha deactivated Cara", ActivityLog.objects.get(verb="deactivated").summary)

    def test_emails_are_logged_with_their_outcome(self):
        send_email("c@example.com", "Hello", "Body", reply_to=["Acme <jobs@acme.com>"])
        self.assertEqual(len(mail.outbox), 1)
        row = ActivityLog.objects.get(kind="email")
        self.assertEqual((row.verb, row.failed), ("sent", False))
        self.assertIn("Reply-To: Acme <jobs@acme.com>", row.detail)

        with self.settings(EMAIL_BACKEND="tests.test_activity.BrokenBackend"):
            with self.assertRaises(ConnectionError):
                send_email.run("d@example.com", "Hi", "Body")
        failed = ActivityLog.objects.get(failed=True)
        self.assertEqual(failed.verb, "failed")
        self.assertIn("ConnectionError", failed.detail)

    def test_a_mail_outage_does_not_fail_the_action(self):
        from apps.notifications.services import notify

        user = User.objects.create_user("c@example.com", PASSWORD, first_name="Cara")
        with self.settings(EMAIL_BACKEND="tests.test_activity.BrokenBackend"):
            notify(user, "test", "Hello", "Body")
        self.assertTrue(user.notifications.filter(title="Hello").exists())
        self.assertEqual(ActivityLog.objects.filter(kind="email", failed=True).count(), 1)

    def test_admin_can_filter_and_search_the_feed(self):
        User.objects.create_user("c@example.com", PASSWORD, first_name="Cara")
        send_email("c@example.com", "Hello", "Body")
        rows = self.client.get("/api/admin/activity/", {"kind": "email"}).data["results"]
        self.assertEqual([r["kind"] for r in rows], ["email"])
        rows = self.client.get("/api/admin/activity/", {"search": "Cara"}).data["results"]
        self.assertEqual(len(rows), 1)
        self.assertEqual(rows[0]["kind_label"], "Account")
        self.assertIn("total", self.client.get("/api/admin/activity/summary/").data)

    def test_only_admins_can_read_it(self):
        User.objects.create_user("c@example.com", PASSWORD, first_name="Cara")
        self.assertEqual(signed_in("c@example.com").get("/api/admin/activity/").status_code, 403)


class BrokenBackend:
    def __init__(self, *args, **kwargs):
        pass

    def send_messages(self, messages):
        raise ConnectionError("SMTP server refused the connection")

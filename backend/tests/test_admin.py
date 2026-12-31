"""The admin overview's numbers, and the "last seen" its user list shows."""

from datetime import timedelta

from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient

from apps.accounts.models import User

PASSWORD = "Str0ng!Passw0rd"


class AdminTest(TestCase):
    def setUp(self):
        self.admin = User.objects.create_superuser("admin@skillhire.dev", PASSWORD, first_name="Admin")
        self.client = APIClient()
        response = self.client.post("/api/auth/login/", {"email": self.admin.email, "password": PASSWORD},
                                    format="json")
        self.assertEqual(response.status_code, 200, response.data)
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {response.data['access']}")

    def test_signing_in_records_last_seen(self):
        self.admin.refresh_from_db()
        self.assertIsNotNone(self.admin.last_login)
        row = next(u for u in self.client.get("/api/admin/users/").data["results"] if u["id"] == self.admin.id)
        self.assertIsNotNone(row["last_login"])

    def test_stats_count_sign_ups_per_day_for_two_weeks(self):
        now = timezone.now()
        for i, days_ago in enumerate([0, 0, 3, 13, 14]):
            user = User.objects.create_user(f"c{i}@example.com", PASSWORD, first_name="C")
            User.objects.filter(pk=user.pk).update(date_joined=now - timedelta(days=days_ago))

        data = self.client.get("/api/admin/stats/").data
        series = data["series"]
        self.assertEqual(len(series), 14)
        self.assertEqual(series[-1]["date"], timezone.localdate().isoformat())
        # The admin and two candidates joined today; the one from 14 days ago is outside the window.
        self.assertEqual(series[-1]["count"], 3)
        self.assertEqual(series[-4]["count"], 1)
        self.assertEqual(series[0]["count"], 1)
        self.assertEqual(sum(d["count"] for d in series), 5)
        self.assertEqual(data["new_users_this_week"], 4)

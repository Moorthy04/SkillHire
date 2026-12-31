"""Fixed-start tests: HR sets how long after the start candidates can still begin."""

from datetime import timedelta
from unittest import mock

from django.test import TestCase
from django.utils import timezone

from apps.accounts.models import User
from apps.applications.models import Application, RoundProgress
from apps.assessments.models import Round, RoundStatus, ScheduleMode
from apps.assessments.serializers import RoundSerializer
from apps.assessments.services import can_start
from apps.jobs.models import Job
from apps.organizations.models import Company


class EntryGraceTest(TestCase):
    def setUp(self):
        self.start = timezone.now().replace(microsecond=0) + timedelta(hours=1)
        company = Company.objects.create(name="Acme Labs", domain="acme.com")
        job = Job.objects.create(company=company, title="Backend Engineer", deadline=self.start + timedelta(days=5))
        candidate = User.objects.create_user("dev@example.com", "x", first_name="Dev")
        self.application = Application.objects.create(job=job, candidate=candidate)
        self.round = Round.objects.create(
            job=job, order=1, title="Aptitude", duration_minutes=60, schedule_mode=ScheduleMode.FIXED,
            opens_at=self.start, closes_at=self.start + timedelta(hours=2), entry_grace_minutes=30,
            status=RoundStatus.OPEN,
        )
        RoundProgress.objects.create(application=self.application, round=self.round)

    def at(self, minutes):
        return mock.patch("django.utils.timezone.now", return_value=self.start + timedelta(minutes=minutes))

    def test_entry_closes_after_the_grace_period(self):
        self.assertEqual(self.round.entry_closes_at, self.start + timedelta(minutes=30))
        with self.at(-1):
            self.assertIn("Opens at", can_start(self.round, self.application))
        with self.at(0):
            self.assertIsNone(can_start(self.round, self.application))
        with self.at(29):
            self.assertIsNone(can_start(self.round, self.application))
        with self.at(30):
            self.assertIn("Entry closed", can_start(self.round, self.application))

    def test_entry_never_outlasts_the_round(self):
        self.round.closes_at = self.start + timedelta(minutes=10)
        self.assertEqual(self.round.entry_closes_at, self.round.closes_at)

    def test_flexible_window_has_no_entry_cutoff(self):
        self.round.schedule_mode = ScheduleMode.WINDOW
        self.assertIsNone(self.round.entry_closes_at)
        with self.at(45):
            self.assertIsNone(can_start(self.round, self.application))

    def test_grace_must_be_shorter_than_the_test(self):
        self.round.status = RoundStatus.DRAFT
        for minutes, ok in [(0, False), (1, True), (59, True), (60, False)]:
            serializer = RoundSerializer(self.round, data={"entry_grace_minutes": minutes}, partial=True)
            self.assertEqual(serializer.is_valid(), ok, (minutes, serializer.errors))

    def test_grace_can_change_while_the_round_runs(self):
        serializer = RoundSerializer(self.round, data={"entry_grace_minutes": 45}, partial=True)
        self.assertTrue(serializer.is_valid(), serializer.errors)

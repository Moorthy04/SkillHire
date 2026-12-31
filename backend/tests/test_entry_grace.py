"""When candidates can begin a test: a fixed start with late entry, or a deadline window spread over days."""

from datetime import timedelta
from unittest import mock

from django.test import TestCase
from django.utils import timezone

from apps.accounts.models import User
from apps.applications.models import Application, ProgressStatus, RoundProgress
from apps.assessments.models import Round, RoundStatus, ScheduleMode
from apps.assessments.serializers import RoundSerializer
from apps.assessments.services import can_start, deadline_moved, send_deadline_reminders, start_attempt
from apps.jobs.models import Job
from apps.notifications.models import Notification
from apps.organizations.models import Company


class RoundTimingTest(TestCase):
    def setUp(self):
        self.start = timezone.now().replace(second=0, microsecond=0) + timedelta(hours=1)
        company = Company.objects.create(name="Acme Labs", domain="acme.com")
        self.job = Job.objects.create(company=company, title="Backend Engineer", deadline=self.start + timedelta(days=9))
        self.candidate = User.objects.create_user("dev@example.com", "x", first_name="Dev")
        self.application = Application.objects.create(job=self.job, candidate=self.candidate)

    def make_round(self, **fields):
        rnd = Round.objects.create(job=self.job, order=Round.objects.count() + 1, title="Aptitude",
                                   duration_minutes=60, status=RoundStatus.OPEN, opens_at=self.start, **fields)
        self.progress = RoundProgress.objects.create(application=self.application, round=rnd)
        return rnd

    def at(self, minutes=0, seconds=0):
        moment = self.start + timedelta(minutes=minutes, seconds=seconds)
        return mock.patch("django.utils.timezone.now", return_value=moment)


class FixedStartTest(RoundTimingTest):
    def setUp(self):
        super().setUp()
        self.round = self.make_round(schedule_mode=ScheduleMode.FIXED, closes_at=self.start + timedelta(hours=2),
                                     entry_grace_minutes=30)

    def test_late_entry_runs_through_its_last_minute(self):
        self.assertEqual(self.round.last_entry_at, self.start + timedelta(minutes=30))
        with self.at(-1):
            self.assertIn("Opens at", can_start(self.round, self.application))
        for minutes, seconds in [(0, 0), (29, 59), (30, 0), (30, 59)]:
            with self.at(minutes, seconds):
                self.assertIsNone(can_start(self.round, self.application), (minutes, seconds))
        with self.at(31):
            self.assertIn("Late entry ended at", can_start(self.round, self.application))

    def test_everyone_finishes_together(self):
        with self.at(20):
            attempt = start_attempt(self.round, self.application, consent=True)
        self.assertEqual(attempt.deadline_at, self.start + timedelta(minutes=60))

    def test_entry_never_outlasts_the_round(self):
        self.round.closes_at = self.start + timedelta(minutes=10)
        self.assertEqual(self.round.last_entry_at, self.round.closes_at)
        with self.at(10):
            self.assertIsNotNone(can_start(self.round, self.application))

    def test_grace_must_be_shorter_than_the_test(self):
        self.round.status = RoundStatus.DRAFT
        for minutes, ok in [(0, False), (1, True), (59, True), (60, False)]:
            serializer = RoundSerializer(self.round, data={"entry_grace_minutes": minutes}, partial=True)
            self.assertEqual(serializer.is_valid(), ok, (minutes, serializer.errors))

    def test_grace_can_change_while_the_round_runs(self):
        serializer = RoundSerializer(self.round, data={"entry_grace_minutes": 45}, partial=True)
        self.assertTrue(serializer.is_valid(), serializer.errors)


class DeadlineWindowTest(RoundTimingTest):
    """Assigned today, submit within three days, any time, still timed once started."""

    def setUp(self):
        super().setUp()
        self.round = self.make_round(schedule_mode=ScheduleMode.WINDOW, closes_at=self.start + timedelta(days=3))

    def test_start_any_time_and_get_the_full_duration(self):
        self.assertIsNone(self.round.last_entry_at)
        self.assertEqual(self.round.start_by_at, self.round.closes_at - timedelta(minutes=60))
        with self.at(2 * 24 * 60):
            attempt = start_attempt(self.round, self.application, consent=True)
        self.assertEqual(attempt.deadline_at, attempt.started_at + timedelta(minutes=60))

    def test_a_late_start_is_cut_short_by_the_deadline(self):
        with self.at(3 * 24 * 60 - 20):
            attempt = start_attempt(self.round, self.application, consent=True)
        self.assertEqual(attempt.deadline_at, self.round.closes_at)

    def test_no_entry_after_the_deadline(self):
        with self.at(3 * 24 * 60):
            self.assertEqual(can_start(self.round, self.application), "This round has closed.")

    def test_one_reminder_a_day_before_the_deadline(self):
        RoundProgress.objects.filter(pk=self.progress.pk).update(created_at=self.start)
        with self.at(24 * 60):  # two days left
            self.assertEqual(send_deadline_reminders(), 0)
        with self.at(2 * 24 * 60 + 1):  # under a day left
            self.assertEqual(send_deadline_reminders(), 1)
            self.assertEqual(send_deadline_reminders(), 0)
        notice = Notification.objects.get(user=self.candidate, kind="round_reminder")
        self.assertIn("start by", notice.body)

    def test_no_reminder_once_started(self):
        RoundProgress.objects.filter(pk=self.progress.pk).update(created_at=self.start)
        with self.at(2 * 24 * 60 + 1):
            start_attempt(self.round, self.application, consent=True)
            self.assertEqual(send_deadline_reminders(), 0)

    def test_moving_the_deadline_stretches_timers_and_tells_candidates(self):
        with self.at(3 * 24 * 60 - 20):
            attempt = start_attempt(self.round, self.application, consent=True)
        previous = self.round.closes_at
        self.round.closes_at = previous + timedelta(days=1)
        self.round.save()
        deadline_moved(self.round, previous)
        attempt.refresh_from_db()
        self.assertEqual(attempt.deadline_at, attempt.started_at + timedelta(minutes=60))
        self.assertTrue(Notification.objects.filter(user=self.candidate, kind="round_deadline").exists())

    def test_a_running_deadline_cant_move_into_the_past(self):
        past = timezone.now() - timedelta(minutes=1)
        serializer = RoundSerializer(self.round, data={"closes_at": past}, partial=True)
        self.assertFalse(serializer.is_valid())
        self.assertIn("closes_at", serializer.errors)

    def test_progress_status_drives_reminders(self):
        self.progress.status = ProgressStatus.COMPLETED
        self.progress.save()
        RoundProgress.objects.filter(pk=self.progress.pk).update(created_at=self.start)
        with self.at(2 * 24 * 60 + 1):
            self.assertEqual(send_deadline_reminders(), 0)

"""When candidates can begin a test, and when it ends: late entry, deadline windows, extensions, violation limits."""

from datetime import timedelta
from unittest import mock

from django.test import TestCase
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from apps.accounts.models import User
from apps.applications.models import Application, ProgressStatus, RoundProgress
from apps.assessments.models import ProctorEvent, Round, RoundStatus, ScheduleMode
from apps.assessments.serializers import RoundSerializer
from apps.assessments.services import (
    can_start, deadline_moved, extend_deadline, finalize_round, record_event, send_deadline_reminders, start_attempt,
)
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


class ExtensionTest(RoundTimingTest):
    """One candidate gets their own, later deadline."""

    def setUp(self):
        super().setUp()
        self.round = self.make_round(schedule_mode=ScheduleMode.WINDOW, closes_at=self.start + timedelta(days=1))
        self.until = self.start + timedelta(days=3)

    def test_an_extension_reopens_the_test_for_that_candidate(self):
        with self.at(2 * 24 * 60):
            self.assertEqual(can_start(self.round, self.application), "This round has closed.")
            extend_deadline(self.progress, self.until)
            self.assertIsNone(can_start(self.round, self.application))
            attempt = start_attempt(self.round, self.application, consent=True)
        self.assertEqual(attempt.deadline_at, attempt.started_at + timedelta(minutes=60))
        self.assertTrue(Notification.objects.filter(user=self.candidate, kind="round_deadline").exists())

    def test_a_running_timer_stretches_to_the_extension(self):
        with self.at(24 * 60 - 20):
            attempt = start_attempt(self.round, self.application, consent=True)
            self.assertEqual(attempt.deadline_at, self.round.closes_at)
            extend_deadline(self.progress, self.until)
        attempt.refresh_from_db()
        self.assertEqual(attempt.deadline_at, attempt.started_at + timedelta(minutes=60))

    def test_extensions_must_outlast_the_round_and_lie_ahead(self):
        with self.at(10):
            with self.assertRaises(ValidationError):
                extend_deadline(self.progress, self.round.closes_at - timedelta(hours=1))
            with self.assertRaises(ValidationError):
                extend_deadline(self.progress, self.start)

    def test_a_running_extension_blocks_finalising(self):
        with self.at(10):
            extend_deadline(self.progress, self.until)
        with self.at(24 * 60 + 5):
            with self.assertRaises(ValidationError):
                finalize_round(self.round, None)
            extend_deadline(self.progress, None)
            self.assertEqual(can_start(self.round, self.application), "This round has closed.")

    def test_a_fixed_start_extension_skips_late_entry_and_gives_full_time(self):
        rnd = self.make_round(schedule_mode=ScheduleMode.FIXED, closes_at=self.start + timedelta(hours=2),
                              entry_grace_minutes=15)
        with self.at(90):
            self.assertIsNotNone(can_start(rnd, self.application))
            extend_deadline(self.progress, self.start + timedelta(days=1))
            attempt = start_attempt(rnd, self.application, consent=True)
        self.assertEqual(attempt.deadline_at, attempt.started_at + timedelta(minutes=60))


class ViolationLimitTest(RoundTimingTest):
    def setUp(self):
        super().setUp()
        self.round = self.make_round(schedule_mode=ScheduleMode.WINDOW, closes_at=self.start + timedelta(days=1),
                                     violation_limit=3)
        with self.at(0):
            self.attempt = start_attempt(self.round, self.application, consent=True)

    def event(self, kind, seconds):
        with self.at(0, seconds):
            event = ProctorEvent.objects.create(attempt=self.attempt, kind=kind)
            return record_event(self.attempt, event)

    def test_auto_submits_at_the_limit(self):
        self.assertEqual(self.event("tab_hidden", 10)["violations"], 1)
        self.assertEqual(self.event("copy", 60)["violations"], 2)
        result = self.event("screenshot", 120)
        self.assertEqual(result, {"violations": 3, "limit": 3, "ended": True})
        self.attempt.refresh_from_db()
        self.assertFalse(self.attempt.is_open)
        self.assertTrue(self.attempt.auto_submitted)

    def test_one_act_counts_once(self):
        self.event("tab_hidden", 10)
        self.assertEqual(self.event("window_blur", 11)["violations"], 1)

    def test_camera_and_microphone_never_end_a_test(self):
        for i, kind in enumerate(["no_face", "multiple_faces", "noise", "camera_off"] * 2):
            self.assertFalse(self.event(kind, 10 * (i + 1))["ended"])
        self.attempt.refresh_from_db()
        self.assertTrue(self.attempt.is_open)

    def test_no_limit_means_no_auto_submit(self):
        Round.objects.filter(pk=self.round.pk).update(violation_limit=None)
        self.attempt.round.refresh_from_db()
        for i in range(5):
            self.assertFalse(self.event("paste", 30 * (i + 1))["ended"])

    def test_limit_must_be_sensible_and_locks_once_started(self):
        self.assertFalse(RoundSerializer(self.round, data={"violation_limit": 0}, partial=True).is_valid())
        self.assertFalse(RoundSerializer(self.round, data={"violation_limit": 5}, partial=True).is_valid())
        self.round.status = RoundStatus.DRAFT
        self.assertTrue(RoundSerializer(self.round, data={"violation_limit": None}, partial=True).is_valid())

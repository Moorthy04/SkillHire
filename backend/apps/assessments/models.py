from datetime import timedelta

from django.db import models

from apps.core.models import TimeStampedModel
from apps.jobs.models import Job


class RoundType(models.TextChoices):
    """How a round is run. HR names the round itself; the format decides the mechanics."""

    TEST = "test", "Online test"
    INTERVIEW = "interview", "Interview"
    LIVE_PRACTICAL = "live_practical", "Live practical"


ASSESSMENT_TYPES = (RoundType.TEST,)
LIVE_TYPES = (RoundType.LIVE_PRACTICAL, RoundType.INTERVIEW)


class CutoffType(models.TextChoices):
    SCORE = "score", "Minimum score (%)"
    TOP_N = "top_n", "Top N candidates"
    PERCENTILE = "percentile", "Top percentile"


class ScheduleMode(models.TextChoices):
    WINDOW = "window", "Any time within a window"
    FIXED = "fixed", "Fixed start time"


class RoundStatus(models.TextChoices):
    DRAFT = "draft", "Not started"
    OPEN = "open", "In progress"
    COMPLETED = "completed", "Completed"


def default_proctoring():
    return {"fullscreen": True, "tab_switch": True, "copy_paste": True, "screenshots": True, "webcam": True,
            "microphone": False}


def default_rubric():
    return [
        {"name": "Problem solving", "max": 10},
        {"name": "Code quality", "max": 10},
        {"name": "Communication", "max": 10},
    ]


class Round(TimeStampedModel):
    job = models.ForeignKey(Job, on_delete=models.CASCADE, related_name="rounds")
    order = models.PositiveIntegerField()
    title = models.CharField(max_length=120)
    round_type = models.CharField(max_length=16, choices=RoundType.choices, default=RoundType.TEST)
    instructions = models.TextField(blank=True)
    interviewer_guide = models.TextField(blank=True, help_text="Interview kit: what to cover and how to score")
    duration_minutes = models.PositiveIntegerField(default=60)

    cutoff_type = models.CharField(max_length=12, choices=CutoffType.choices, default=CutoffType.SCORE)
    cutoff_value = models.DecimalField(max_digits=6, decimal_places=2, default=60)

    schedule_mode = models.CharField(max_length=8, choices=ScheduleMode.choices, default=ScheduleMode.WINDOW)
    opens_at = models.DateTimeField(null=True, blank=True)
    closes_at = models.DateTimeField(null=True, blank=True)
    entry_grace_minutes = models.PositiveIntegerField(
        default=15, help_text="Fixed start only: how long after the start candidates can still begin")

    proctoring = models.JSONField(default=default_proctoring, blank=True)
    violation_limit = models.PositiveSmallIntegerField(
        null=True, blank=True, help_text="Submit the test automatically after this many violations; empty means never")
    shuffle_questions = models.BooleanField(default=True)
    rubric = models.JSONField(default=default_rubric, blank=True, help_text="Scorecard criteria for live rounds")
    status = models.CharField(max_length=10, choices=RoundStatus.choices, default=RoundStatus.DRAFT)

    class Meta:
        ordering = ["order"]
        unique_together = [("job", "order")]

    def __str__(self):
        return f"{self.job.title} · R{self.order} {self.title}"

    @property
    def is_assessment(self):
        return self.round_type in ASSESSMENT_TYPES

    @property
    def is_live(self):
        return self.round_type in LIVE_TYPES

    @property
    def max_score(self):
        if self.is_live:
            return sum(c.get("max", 0) for c in self.rubric or [])
        return sum(q.marks for q in self.questions.all())

    @property
    def last_entry_at(self):
        """Fixed start only: the last minute a candidate can begin. A 9:00 start with 30 minutes of grace
        lets people in until 9:30 and turns them away from 9:31. None for a deadline window."""
        if self.schedule_mode != ScheduleMode.FIXED or not self.opens_at:
            return None
        last = (self.opens_at + timedelta(minutes=self.entry_grace_minutes)).replace(second=0, microsecond=0)
        return min(last, self.closes_at) if self.closes_at else last

    @property
    def entry_ends_at(self):
        """The moment entry is refused: the end of the last entry minute, or the round's close."""
        last = self.last_entry_at
        if not last:
            return self.closes_at
        ends = last + timedelta(minutes=1)
        return min(ends, self.closes_at) if self.closes_at else ends

    @property
    def start_by_at(self):
        """Deadline window only: start by this time to get the full duration before the round closes."""
        if self.schedule_mode != ScheduleMode.WINDOW or not self.closes_at:
            return None
        return self.closes_at - timedelta(minutes=self.duration_minutes)

    def closes_for(self, extended_until=None):
        """The deadline one candidate works to: the round's own, or their extension if it runs later."""
        if extended_until and (not self.closes_at or extended_until > self.closes_at):
            return extended_until
        return self.closes_at

    def attempt_deadline(self, started_at, extended_until=None):
        """When an attempt begun at `started_at` must be submitted. A candidate with an extension gets the
        full time from whenever they start, even in a fixed-start round."""
        if self.schedule_mode == ScheduleMode.FIXED and self.opens_at and not extended_until:
            deadline = self.opens_at + timedelta(minutes=self.duration_minutes)
        else:
            deadline = started_at + timedelta(minutes=self.duration_minutes)
        closes = self.closes_for(extended_until)
        return min(deadline, closes) if closes else deadline

    def next_round(self):
        return self.job.rounds.filter(order__gt=self.order).order_by("order").first()

    def previous_round(self):
        return self.job.rounds.filter(order__lt=self.order).order_by("-order").first()


class QuestionKind(models.TextChoices):
    MCQ_SINGLE = "mcq_single", "Single correct answer"
    MCQ_MULTI = "mcq_multi", "Multiple correct answers"
    CODING = "coding", "Coding problem"
    DATABASE = "database", "Database problem (SQL or pandas)"


# Kinds answered in the code editor and graded on test cases, rather than by picking options.
PROBLEM_KINDS = {QuestionKind.CODING, QuestionKind.DATABASE}


class Question(TimeStampedModel):
    round = models.ForeignKey(Round, on_delete=models.CASCADE, related_name="questions")
    kind = models.CharField(max_length=12, choices=QuestionKind.choices, default=QuestionKind.MCQ_SINGLE)
    title = models.CharField(max_length=200, blank=True)
    body = models.TextField()
    options = models.JSONField(default=list, blank=True, help_text='[{"id": "a", "text": "..."}]')
    correct_options = models.JSONField(default=list, blank=True)
    marks = models.DecimalField(max_digits=6, decimal_places=2, default=1)
    negative_marks = models.DecimalField(max_digits=6, decimal_places=2, default=0)
    languages = models.JSONField(default=list, blank=True)
    starter_code = models.JSONField(default=dict, blank=True)
    # Database problems: the tables, as [{"name": "employees", "columns": [{"name": "id", "type": "integer"}]}],
    # and whether the result's row order is part of the answer (only when the problem asks for an ORDER BY).
    schema = models.JSONField(default=list, blank=True)
    order_matters = models.BooleanField(default=False)
    time_limit_seconds = models.PositiveIntegerField(default=5)
    order = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ["order", "id"]

    def __str__(self):
        return self.title or self.body[:60]


class TestCase(models.Model):
    question = models.ForeignKey(Question, on_delete=models.CASCADE, related_name="test_cases")
    input = models.TextField(blank=True)
    expected_output = models.TextField()
    is_sample = models.BooleanField(default=False, help_text="Sample cases are shown to the candidate")
    weight = models.PositiveIntegerField(default=1)

    class Meta:
        ordering = ["-is_sample", "id"]


class AttemptStatus(models.TextChoices):
    IN_PROGRESS = "in_progress", "In progress"
    SUBMITTED = "submitted", "Submitted"
    TIMED_OUT = "timed_out", "Submitted at time-out"


class Attempt(TimeStampedModel):
    application = models.ForeignKey("applications.Application", on_delete=models.CASCADE, related_name="attempts")
    round = models.ForeignKey(Round, on_delete=models.CASCADE, related_name="attempts")
    status = models.CharField(max_length=12, choices=AttemptStatus.choices, default=AttemptStatus.IN_PROGRESS)
    started_at = models.DateTimeField()
    deadline_at = models.DateTimeField()
    submitted_at = models.DateTimeField(null=True, blank=True)
    question_order = models.JSONField(default=list)
    score = models.DecimalField(max_digits=8, decimal_places=2, default=0)
    max_score = models.DecimalField(max_digits=8, decimal_places=2, default=0)
    flag_count = models.PositiveIntegerField(default=0)
    consent_given = models.BooleanField(default=False)
    auto_submitted = models.BooleanField(default=False, help_text="Submitted by the violation limit")

    class Meta:
        unique_together = [("application", "round")]

    @property
    def is_open(self):
        return self.status == AttemptStatus.IN_PROGRESS


class Answer(TimeStampedModel):
    attempt = models.ForeignKey(Attempt, on_delete=models.CASCADE, related_name="answers")
    question = models.ForeignKey(Question, on_delete=models.CASCADE, related_name="+")
    selected_options = models.JSONField(default=list, blank=True)
    code = models.TextField(blank=True)
    language = models.CharField(max_length=20, blank=True)
    score = models.DecimalField(max_digits=8, decimal_places=2, default=0)
    test_results = models.JSONField(default=list, blank=True)
    marked = models.BooleanField(default=False)  # the candidate flagged it to revisit
    visited = models.BooleanField(default=False)

    class Meta:
        unique_together = [("attempt", "question")]


class ProctorEventKind(models.TextChoices):
    TAB_HIDDEN = "tab_hidden", "Left the test tab"
    WINDOW_BLUR = "window_blur", "Switched to another window"
    FULLSCREEN_EXIT = "fullscreen_exit", "Exited full screen"
    COPY = "copy", "Tried to copy"
    PASTE = "paste", "Tried to paste"
    NO_FACE = "no_face", "No face visible"
    MULTIPLE_FACES = "multiple_faces", "More than one face"
    NOISE = "noise", "Background voices or noise"
    CAMERA_OFF = "camera_off", "Camera stopped"
    SCREENSHOT = "screenshot", "Tried to take a screenshot"
    SNAPSHOT = "snapshot", "Webcam snapshot"


FLAGGED_KINDS = {k for k in ProctorEventKind.values if k != ProctorEventKind.SNAPSHOT}

# What the candidate does, as opposed to what a camera or microphone guesses. Only these count toward a
# round's violation limit: face and noise detection misfire too easily to end anyone's test.
VIOLATION_KINDS = {
    ProctorEventKind.TAB_HIDDEN, ProctorEventKind.WINDOW_BLUR, ProctorEventKind.FULLSCREEN_EXIT,
    ProctorEventKind.COPY, ProctorEventKind.PASTE, ProctorEventKind.SCREENSHOT,
}


class ProctorEvent(models.Model):
    attempt = models.ForeignKey(Attempt, on_delete=models.CASCADE, related_name="events")
    kind = models.CharField(max_length=16, choices=ProctorEventKind.choices)
    detail = models.CharField(max_length=200, blank=True)
    snapshot = models.ImageField(upload_to="proctoring/", blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["created_at"]

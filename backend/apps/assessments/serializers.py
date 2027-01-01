from django.db import transaction
from django.utils import timezone
from rest_framework import serializers

from apps.organizations.views import company_of

from .models import (
    LIVE_TYPES, PROBLEM_KINDS, Answer, Attempt, ProctorEvent, Question, QuestionKind, Round, RoundStatus, RoundType,
    ScheduleMode, TestCase,
)

DEFAULT_RUBRIC = {
    RoundType.TEST: [],
    RoundType.INTERVIEW: [
        {"name": "Role knowledge", "max": 10},
        {"name": "Problem solving", "max": 10},
        {"name": "Communication", "max": 10},
    ],
    RoundType.LIVE_PRACTICAL: [
        {"name": "Problem solving", "max": 10},
        {"name": "Code quality", "max": 10},
        {"name": "Communication", "max": 10},
    ],
}
from .data_runner import engine_labels, engine_status, parse_case_input, parse_expected, validate_schema
from .runner import available_languages, runner_status
from .services import violation_count


class TestCaseSerializer(serializers.ModelSerializer):
    id = serializers.IntegerField(required=False)

    class Meta:
        model = TestCase
        fields = ["id", "input", "expected_output", "is_sample", "weight"]


class QuestionSerializer(serializers.ModelSerializer):
    test_cases = TestCaseSerializer(many=True, required=False)

    class Meta:
        model = Question
        fields = [
            "id", "round", "kind", "title", "body", "options", "correct_options", "marks", "negative_marks",
            "languages", "starter_code", "schema", "order_matters", "time_limit_seconds", "order", "test_cases",
        ]

    def validate_round(self, rnd):
        if rnd.job.company != company_of(self.context["request"].user):
            raise serializers.ValidationError("Round not found.")
        if rnd.status != RoundStatus.DRAFT:
            raise serializers.ValidationError("Questions can't change once a round has started.")
        if not rnd.is_assessment:
            raise serializers.ValidationError("Live rounds use a scorecard instead of questions.")
        return rnd

    def validate(self, data):
        kind = data.get("kind", getattr(self.instance, "kind", QuestionKind.MCQ_SINGLE))
        if kind == QuestionKind.CODING:
            languages = data.get("languages", getattr(self.instance, "languages", []))
            if not languages:
                raise serializers.ValidationError({"languages": "Allow at least one language."})
            unknown = set(languages) - set(available_languages())
            if unknown:
                raise serializers.ValidationError({"languages": f"Not available: {', '.join(sorted(unknown))}"})
            return data
        if kind == QuestionKind.DATABASE:
            return self._validate_database(data)
        options = data.get("options", getattr(self.instance, "options", []))
        correct = data.get("correct_options", getattr(self.instance, "correct_options", []))
        ids = [o.get("id") for o in options]
        if len(options) < 2:
            raise serializers.ValidationError({"options": "Add at least two options."})
        if len(set(ids)) != len(ids) or any(not o.get("text", "").strip() for o in options):
            raise serializers.ValidationError({"options": "Every option needs text."})
        if not correct or not set(correct) <= set(ids):
            raise serializers.ValidationError({"correct_options": "Mark the correct answer."})
        if kind == QuestionKind.MCQ_SINGLE and len(correct) != 1:
            raise serializers.ValidationError({"correct_options": "Single-answer questions have exactly one correct option."})
        return data

    def _validate_database(self, data):
        engines = data.get("languages", getattr(self.instance, "languages", []))
        if not engines:
            raise serializers.ValidationError({"languages": "Allow at least one database."})
        unknown = set(engines) - set(engine_labels())
        if unknown:
            raise serializers.ValidationError({"languages": f"Not supported: {', '.join(sorted(unknown))}"})
        schema = data.get("schema", getattr(self.instance, "schema", []))
        problems = validate_schema(schema)
        if problems:
            raise serializers.ValidationError({"schema": problems[0]})
        for number, case in enumerate(data.get("test_cases") or [], 1):
            try:
                parse_case_input(schema, case.get("input", ""))
                parse_expected(case.get("expected_output", ""))
            except ValueError as exc:
                raise serializers.ValidationError({"test_cases": f"Test {number}: {exc}"}) from exc
        return data

    @transaction.atomic
    def create(self, data):
        cases = data.pop("test_cases", [])
        if "order" not in data:
            data["order"] = data["round"].questions.count()
        question = Question.objects.create(**data)
        self._save_cases(question, cases)
        return question

    @transaction.atomic
    def update(self, question, data):
        cases = data.pop("test_cases", None)
        if question.round.status != RoundStatus.DRAFT:
            raise serializers.ValidationError({"detail": "Questions can't change once a round has started."})
        question = super().update(question, data)
        if cases is not None:
            self._save_cases(question, cases)
        return question

    def _save_cases(self, question, cases):
        question.test_cases.all().delete()
        TestCase.objects.bulk_create(
            TestCase(question=question, **{k: v for k, v in c.items() if k != "id"}) for c in cases
        )


class RoundSerializer(serializers.ModelSerializer):
    question_count = serializers.IntegerField(source="questions.count", read_only=True)
    question_mix = serializers.SerializerMethodField()
    max_score = serializers.DecimalField(max_digits=8, decimal_places=2, read_only=True)
    counts = serializers.SerializerMethodField()

    class Meta:
        model = Round
        fields = [
            "id", "job", "order", "title", "round_type", "instructions", "interviewer_guide", "duration_minutes",
            "cutoff_type", "cutoff_value", "schedule_mode", "opens_at", "closes_at", "entry_grace_minutes",
            "proctoring", "violation_limit", "shuffle_questions", "rubric", "status", "question_count", "question_mix", "max_score", "counts",
        ]
        read_only_fields = ["status"]
        validators = []  # Order is assigned here, so the (job, order) uniqueness check would only get in the way.

    order = serializers.IntegerField(required=False, min_value=1)

    # Once a round is running, only its window can move.
    LOCKED_AFTER_START = {"round_type", "cutoff_type", "cutoff_value", "duration_minutes", "proctoring",
                          "violation_limit", "rubric",
                          "shuffle_questions", "schedule_mode", "opens_at", "job"}

    def get_question_mix(self, rnd):
        kinds = [q.kind for q in rnd.questions.all()]
        return {"choice": sum(k not in PROBLEM_KINDS for k in kinds), "coding": sum(k in PROBLEM_KINDS for k in kinds)}

    def validate_title(self, title):
        title = title.strip()
        if not title:
            raise serializers.ValidationError("Give the round a name.")
        return title

    def get_counts(self, rnd):
        from collections import Counter

        counter = Counter(rnd.progress.values_list("status", flat=True))
        return {"total": sum(counter.values()), **counter}

    def validate_job(self, job):
        if job.company != company_of(self.context["request"].user):
            raise serializers.ValidationError("Job not found.")
        return job

    def validate_duration_minutes(self, minutes):
        if not 5 <= minutes <= 600:
            raise serializers.ValidationError("Choose between 5 and 600 minutes.")
        return minutes

    def validate_violation_limit(self, limit):
        if limit is not None and not 1 <= limit <= 50:
            raise serializers.ValidationError("Choose between 1 and 50, or leave it off.")
        return limit

    def validate_entry_grace_minutes(self, minutes):
        if not 1 <= minutes <= 240:
            raise serializers.ValidationError("Choose between 1 and 240 minutes.")
        return minutes

    def validate_rubric(self, rubric):
        for item in rubric or []:
            if not str(item.get("name", "")).strip() or float(item.get("max", 0)) <= 0:
                raise serializers.ValidationError("Each criterion needs a name and a maximum score above 0.")
        return rubric

    def validate(self, data):
        instance = self.instance
        if instance and instance.status != RoundStatus.DRAFT:
            changed = {k for k, v in data.items() if k in self.LOCKED_AFTER_START and getattr(instance, k) != v}
            if changed:
                raise serializers.ValidationError({"detail": "This round has started. Only its closing time and late entry can change."})
        round_type = data.get("round_type", getattr(instance, "round_type", RoundType.TEST))
        if instance and round_type != instance.round_type and instance.questions.exists():
            raise serializers.ValidationError({"round_type": "Remove this round's questions before changing its format."})
        cutoff_type = data.get("cutoff_type", getattr(instance, "cutoff_type", "score"))
        cutoff_value = data.get("cutoff_value", getattr(instance, "cutoff_value", 0))
        if cutoff_type in ("score", "percentile") and not 0 <= cutoff_value <= 100:
            raise serializers.ValidationError({"cutoff_value": "Enter a value between 0 and 100."})
        if cutoff_type == "top_n" and cutoff_value < 1:
            raise serializers.ValidationError({"cutoff_value": "Enter at least 1."})
        opens, closes = data.get("opens_at", getattr(instance, "opens_at", None)), data.get(
            "closes_at", getattr(instance, "closes_at", None))
        if (instance and instance.status == RoundStatus.OPEN and "closes_at" in data and closes
                and closes != instance.closes_at and closes <= timezone.now()):
            raise serializers.ValidationError({"closes_at": "Pick a time that hasn't passed yet."})
        if opens and closes and closes <= opens:
            raise serializers.ValidationError({"closes_at": "Must be after the opening time."})
        mode = data.get("schedule_mode", getattr(instance, "schedule_mode", ScheduleMode.WINDOW))
        grace = data.get("entry_grace_minutes", getattr(instance, "entry_grace_minutes", 15))
        duration = data.get("duration_minutes", getattr(instance, "duration_minutes", 60))
        if mode == ScheduleMode.FIXED and grace >= duration:
            raise serializers.ValidationError(
                {"entry_grace_minutes": f"Keep late entry shorter than the test ({duration} minutes)."})
        rubric = data.get("rubric", getattr(instance, "rubric", None))
        if round_type in LIVE_TYPES and not rubric:
            if "rubric" in data:
                raise serializers.ValidationError({"rubric": "Add at least one scorecard criterion."})
            data["rubric"] = DEFAULT_RUBRIC[round_type]
        if not instance and "rubric" not in data:
            data["rubric"] = DEFAULT_RUBRIC[round_type]
        return data

    def create(self, data):
        job = data["job"]
        data.setdefault("order", job.rounds.count() + 1)
        if job.rounds.filter(order=data["order"]).exists():
            data["order"] = job.rounds.count() + 1
        return super().create(data)


class HRRoundDetailSerializer(RoundSerializer):
    questions = QuestionSerializer(many=True, read_only=True)

    class Meta(RoundSerializer.Meta):
        fields = RoundSerializer.Meta.fields + ["questions"]


# ---------- Candidate-facing ----------

class CandidateQuestionSerializer(serializers.ModelSerializer):
    """A question as the candidate sees it: no answers, only the sample test cases."""

    sample_cases = serializers.SerializerMethodField()
    multiple = serializers.SerializerMethodField()
    hidden_case_count = serializers.SerializerMethodField()

    class Meta:
        model = Question
        fields = ["id", "kind", "title", "body", "options", "marks", "negative_marks", "languages", "starter_code",
                  "schema", "order_matters", "time_limit_seconds", "sample_cases", "hidden_case_count", "multiple"]

    def to_representation(self, q):
        data = super().to_representation(q)
        # Offer only what this server can run, so nobody picks a language that fails on test day. If none of a
        # question's choices can run, keep them all: the candidate then sees why instead of an empty picker.
        runnable = self.context.get("runnable")
        if runnable is not None:
            usable = [key for key in data["languages"] if key in runnable]
            data["languages"] = usable or data["languages"]
        return data

    def get_sample_cases(self, q):
        return [{"input": c.input, "expected_output": c.expected_output} for c in q.test_cases.all() if c.is_sample]

    def get_hidden_case_count(self, q):
        return sum(1 for c in q.test_cases.all() if not c.is_sample)

    def get_multiple(self, q):
        return q.kind == QuestionKind.MCQ_MULTI


class CandidateAnswerSerializer(serializers.ModelSerializer):
    class Meta:
        model = Answer
        fields = ["question", "selected_options", "code", "language", "marked", "visited", "updated_at"]


class CandidateAttemptSerializer(serializers.ModelSerializer):
    questions = serializers.SerializerMethodField()
    answers = CandidateAnswerSerializer(many=True, read_only=True)
    round = serializers.SerializerMethodField()
    job_title = serializers.CharField(source="round.job.title", read_only=True)
    company_name = serializers.CharField(source="round.job.company.name", read_only=True)
    server_time = serializers.SerializerMethodField()
    language_labels = serializers.SerializerMethodField()
    violations = serializers.SerializerMethodField()

    class Meta:
        model = Attempt
        fields = ["id", "status", "started_at", "deadline_at", "submitted_at", "server_time", "round", "job_title",
                  "company_name", "questions", "answers", "language_labels", "violations", "auto_submitted"]

    def get_questions(self, attempt):
        if not attempt.is_open:
            return []
        by_id = {q.id: q for q in Question.objects.filter(id__in=attempt.question_order).prefetch_related("test_cases")}
        runnable = {k for k, ok in runner_status()["languages"].items() if ok} | {
            k for k, ok in engine_status().items() if ok}
        return CandidateQuestionSerializer([by_id[i] for i in attempt.question_order if i in by_id], many=True,
                                           context={"runnable": runnable}).data

    def get_round(self, attempt):
        r = attempt.round
        return {"id": r.id, "title": r.title, "round_type": r.round_type, "instructions": r.instructions,
                "duration_minutes": r.duration_minutes, "proctoring": r.proctoring,
                "violation_limit": r.violation_limit}

    def get_violations(self, attempt):
        return violation_count(attempt)

    def get_server_time(self, attempt):
        from django.utils import timezone

        return timezone.now()

    def get_language_labels(self, attempt):
        return {**available_languages(), **engine_labels()}


class ProctorEventSerializer(serializers.ModelSerializer):
    class Meta:
        model = ProctorEvent
        fields = ["id", "kind", "detail", "snapshot", "created_at"]
        read_only_fields = ["id", "created_at"]


# ---------- HR review of an attempt ----------

class ReviewAnswerSerializer(serializers.ModelSerializer):
    question = QuestionSerializer(read_only=True)

    class Meta:
        model = Answer
        fields = ["id", "question", "selected_options", "code", "language", "score", "test_results", "marked"]


class HRAttemptSerializer(serializers.ModelSerializer):
    answers = ReviewAnswerSerializer(many=True, read_only=True)
    events = ProctorEventSerializer(many=True, read_only=True)
    candidate = serializers.CharField(source="application.candidate.full_name", read_only=True)

    class Meta:
        model = Attempt
        fields = ["id", "candidate", "status", "started_at", "deadline_at", "submitted_at", "score", "max_score",
                  "flag_count", "auto_submitted", "violations", "violation_limit", "answers", "events"]

    violations = serializers.SerializerMethodField()
    violation_limit = serializers.IntegerField(source="round.violation_limit", read_only=True)

    def get_violations(self, attempt):
        return violation_count(attempt)

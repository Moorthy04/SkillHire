from types import SimpleNamespace

from django.db import transaction
from django.db.models import F, Q
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.utils.dateparse import parse_datetime
from rest_framework import mixins, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.response import Response
from rest_framework.throttling import UserRateThrottle
from rest_framework.views import APIView

from apps.applications.models import Application, RoundProgress
from apps.core.permissions import IsCandidate, IsHR
from apps.organizations.views import company_of

from . import services
from .models import PROBLEM_KINDS, Attempt, Question, QuestionKind, Round, RoundStatus
from .data_runner import engine_labels, engine_status, run_data_against, validate_schema
from .runner import available_languages, run_against, run_code, runner_status
from .serializers import (
    CandidateAttemptSerializer, HRAttemptSerializer, HRRoundDetailSerializer, ProctorEventSerializer,
    QuestionSerializer, RoundSerializer,
)


class LanguagesView(APIView):
    def get(self, request):
        return Response(available_languages())


class RunnerStatusView(APIView):
    """Which languages this server's code runner can execute now, so HR isn't surprised on test day."""

    permission_classes = [IsHR]

    def get(self, request):
        return Response({**runner_status(), "engines": engine_status(), "engine_labels": engine_labels()})


# ---------- HR ----------

class HRRoundViewSet(viewsets.ModelViewSet):
    permission_classes = [IsHR]
    filterset_fields = ["job"]
    pagination_class = None

    def get_serializer_class(self):
        return HRRoundDetailSerializer if self.action == "retrieve" else RoundSerializer

    def get_queryset(self):
        return Round.objects.filter(job__company=company_of(self.request.user)).prefetch_related(
            "questions__test_cases").order_by("order")

    @transaction.atomic
    def perform_update(self, serializer):
        previous_closes_at = serializer.instance.closes_at
        rnd = serializer.save()
        if rnd.status == RoundStatus.OPEN and rnd.is_assessment:
            services.deadline_moved(rnd, previous_closes_at)

    def perform_destroy(self, rnd):
        if rnd.status != RoundStatus.DRAFT:
            raise ValidationError({"detail": "A round that has started can't be deleted."})
        job = rnd.job
        rnd.delete()
        services.renumber_rounds(job)

    @action(detail=False, methods=["post"])
    def reorder(self, request):
        ids = [int(i) for i in request.data.get("ids", [])]
        rounds = list(self.get_queryset().filter(id__in=ids))
        if len(rounds) != len(ids) or len({r.job_id for r in rounds}) != 1:
            raise ValidationError({"detail": "Send every round of one job."})
        if any(r.status != RoundStatus.DRAFT for r in rounds):
            raise ValidationError({"detail": "Rounds can't be reordered once the process has started."})
        for offset, rid in enumerate(ids):
            Round.objects.filter(pk=rid).update(order=1000 + offset)
        for index, rid in enumerate(ids, start=1):
            Round.objects.filter(pk=rid).update(order=index)
        return Response(RoundSerializer(self.get_queryset().filter(job_id=rounds[0].job_id), many=True,
                                        context={"request": request}).data)

    @action(detail=True, methods=["post"])
    def duplicate(self, request, pk=None):
        rnd = self.get_object()
        copy = services.clone_round(rnd, rnd.job, rnd.job.rounds.count() + 1, f"{rnd.title} (copy)"[:120])
        return Response(RoundSerializer(copy, context={"request": request}).data, status=201)

    @action(detail=True, methods=["post"], url_path="reorder-questions")
    def reorder_questions(self, request, pk=None):
        rnd = self.get_object()
        if rnd.status != RoundStatus.DRAFT:
            raise ValidationError({"detail": "Questions can't change once a round has started."})
        ids = [int(i) for i in request.data.get("ids", [])]
        if sorted(ids) != sorted(rnd.questions.values_list("id", flat=True)):
            raise ValidationError({"detail": "Send every question of this round."})
        for index, qid in enumerate(ids):
            Question.objects.filter(pk=qid).update(order=index)
        return Response({"ok": True})

    @action(detail=True, methods=["post"])
    def start(self, request, pk=None):
        rnd = self.get_object()
        if rnd.job.status != "published":
            raise ValidationError({"detail": "Publish the job before starting its rounds."})
        invited = services.start_round(rnd, request.user)
        return Response({"invited": invited, "round": RoundSerializer(rnd, context={"request": request}).data})

    @action(detail=True)
    def ranking(self, request, pk=None):
        rnd = self.get_object()
        if rnd.is_assessment and rnd.status == RoundStatus.OPEN:
            services.close_expired_attempts(rnd)
        cutoff_type = request.query_params.get("cutoff_type") or rnd.cutoff_type
        cutoff_value = request.query_params.get("cutoff_value") or rnd.cutoff_value
        ranking, threshold = services.rank_round(rnd, cutoff_type, cutoff_value)
        attempts = {a.application_id: a for a in rnd.attempts.all()}
        rows = []
        for row in ranking:
            p = row["progress"]
            attempt = attempts.get(p.application_id)
            candidate = p.application.candidate
            rows.append({
                "progress_id": p.id, "application_id": p.application_id, "rank": row["rank"],
                "qualifies": row["qualifies"], "status": p.status, "score": p.score, "max_score": p.max_score,
                "percentage": p.percentage, "hr_override": p.hr_override,
                "candidate": {"id": candidate.id, "name": candidate.full_name, "email": candidate.email,
                              "avatar": request.build_absolute_uri(candidate.avatar.url) if candidate.avatar else None},
                "attempt_id": attempt.id if attempt else None, "flags": attempt.flag_count if attempt else 0,
                "auto_submitted": bool(attempt and attempt.auto_submitted), "extended_until": p.extended_until,
            })
        extended = services.extensions_running(rnd)
        return Response({
            "extensions_running": extended.count(),
            "extensions_until": max(extended.values_list("extended_until", flat=True), default=None),
            "round": RoundSerializer(rnd, context={"request": request}).data, "threshold": threshold,
            "cutoff_type": cutoff_type, "cutoff_value": cutoff_value, "rows": rows,
            "qualifying": sum(1 for r in rows if r["qualifies"]),
        })

    @action(detail=True, methods=["post"])
    def extend(self, request, pk=None):
        """Give one candidate more time: {"progress": id, "until": iso or null}."""
        rnd = self.get_object()
        progress = get_object_or_404(RoundProgress, pk=request.data.get("progress"), round=rnd)
        until = request.data.get("until")
        if until:
            until = parse_datetime(str(until))
            if until is None:
                raise ValidationError({"until": "Enter a valid date and time."})
            if timezone.is_naive(until):
                until = timezone.make_aware(until)
        progress = services.extend_deadline(progress, until or None)
        return Response({"progress_id": progress.id, "extended_until": progress.extended_until})

    @action(detail=True, methods=["post"])
    def finalize(self, request, pk=None):
        rnd = self.get_object()
        result = services.finalize_round(
            rnd, request.user, request.data.get("cutoff_type"), request.data.get("cutoff_value"),
            request.data.get("overrides"),
        )
        return Response(result)


class HRQuestionViewSet(viewsets.ModelViewSet):
    serializer_class = QuestionSerializer
    permission_classes = [IsHR]
    filterset_fields = ["round"]
    pagination_class = None

    def get_queryset(self):
        return Question.objects.filter(round__job__company=company_of(self.request.user)).prefetch_related("test_cases")

    def perform_destroy(self, question):
        if question.round.status != RoundStatus.DRAFT:
            raise ValidationError({"detail": "Questions can't change once a round has started."})
        question.delete()

    @action(detail=False, methods=["post"])
    @transaction.atomic
    def bulk(self, request):
        """Add several questions at once, from an import or the question bank."""
        items = request.data.get("questions") or []
        if not isinstance(items, list) or not items:
            raise ValidationError({"detail": "Send at least one question."})
        if len(items) > 200:
            raise ValidationError({"detail": "Import at most 200 questions at a time."})
        round_id = request.data.get("round")
        created, errors = [], {}
        for index, item in enumerate(items):
            item = {k: v for k, v in item.items() if k not in ("id", "order", "source")}
            serializer = self.get_serializer(data={**item, "round": round_id})
            if serializer.is_valid():
                created.append(serializer)
            else:
                errors[index + 1] = serializer.errors
        if errors:
            raise ValidationError({"detail": f"Question {min(errors)} has a problem.", "questions": errors})
        return Response(self.get_serializer([s.save() for s in created], many=True).data, status=201)

    @action(detail=True, methods=["post"])
    def duplicate(self, request, pk=None):
        question = self.get_object()
        if question.round.status != RoundStatus.DRAFT:
            raise ValidationError({"detail": "Questions can't change once a round has started."})
        question.round.questions.filter(order__gt=question.order).update(order=F("order") + 1)
        copy = services.copy_question(question, question.round, question.order + 1)
        return Response(self.get_serializer(copy).data, status=201)

    @action(detail=False)
    def bank(self, request):
        """Questions from the company's other rounds, to reuse."""
        qs = self.get_queryset().select_related("round__job").order_by("-created_at")
        if request.query_params.get("exclude_round"):
            qs = qs.exclude(round_id=request.query_params["exclude_round"])
        if request.query_params.get("kind") == "coding":
            qs = qs.filter(kind__in=PROBLEM_KINDS)
        elif request.query_params.get("kind") == "choice":
            qs = qs.exclude(kind__in=PROBLEM_KINDS)
        term = (request.query_params.get("search") or "").strip()
        if term:
            qs = qs.filter(Q(body__icontains=term) | Q(title__icontains=term))
        seen, rows = set(), []
        for question in qs[:400]:
            key = (question.kind, question.title.strip().lower(), question.body.strip().lower())
            if key in seen:
                continue
            seen.add(key)
            rows.append({**self.get_serializer(question).data, "source": {
                "round": question.round.title, "job": question.round.job.title}})
            if len(rows) == 150:
                break
        return Response(rows)

    @action(detail=False, methods=["post"], url_path="run-database")
    def run_database(self, request):
        """Run a reference answer on a database problem that isn't saved yet, so HR can fill in expected results."""
        schema = request.data.get("schema") or []
        problems = validate_schema(schema)
        if problems:
            raise ValidationError({"schema": problems[0]})
        draft = SimpleNamespace(schema=schema, order_matters=bool(request.data.get("order_matters")),
                                time_limit_seconds=min(max(int(request.data.get("time_limit_seconds") or 5), 1), 15))
        cases = [SimpleNamespace(id=i, input=c.get("input", ""), expected_output=c.get("expected_output", ""),
                                 is_sample=bool(c.get("is_sample")), weight=int(c.get("weight") or 1))
                 for i, c in enumerate(request.data.get("test_cases") or [])][:50]
        results = run_data_against(request.data.get("language"), request.data.get("code", ""), draft, cases)
        return Response({"results": results, "passed": sum(r["passed"] for r in results), "total": len(results)})

    @action(detail=True, methods=["post"])
    def run(self, request, pk=None):
        """Let HR check a reference solution against every test case."""
        question = self.get_object()
        if question.kind == QuestionKind.DATABASE:
            results = run_data_against(request.data.get("language"), request.data.get("code", ""), question,
                                       list(question.test_cases.all()))
            return Response({"results": results, "passed": sum(r["passed"] for r in results), "total": len(results)})
        if question.kind != QuestionKind.CODING:
            raise ValidationError({"detail": "Only coding problems can be run."})
        results = run_against(request.data.get("language"), request.data.get("code", ""),
                              list(question.test_cases.all()), question.time_limit_seconds)
        return Response({"results": results, "passed": sum(r["passed"] for r in results), "total": len(results)})


class HRAttemptViewSet(mixins.RetrieveModelMixin, viewsets.GenericViewSet):
    serializer_class = HRAttemptSerializer
    permission_classes = [IsHR]

    def get_queryset(self):
        return Attempt.objects.filter(round__job__company=company_of(self.request.user)).prefetch_related(
            "answers__question__test_cases", "events").select_related("application__candidate")


# ---------- Candidate ----------

class RunThrottle(UserRateThrottle):
    rate = "30/min"


class AttemptViewSet(mixins.RetrieveModelMixin, viewsets.GenericViewSet):
    serializer_class = CandidateAttemptSerializer
    permission_classes = [IsCandidate]
    parser_classes = [JSONParser, MultiPartParser, FormParser]

    def get_queryset(self):
        return Attempt.objects.filter(application__candidate=self.request.user).select_related("round__job__company")

    def retrieve(self, request, *args, **kwargs):
        attempt = self.get_object()
        if attempt.is_open and timezone.now() >= attempt.deadline_at:
            services.submit_attempt(attempt, timed_out=True)
            attempt.refresh_from_db()
        return Response(self.get_serializer(attempt).data)

    @action(detail=False, methods=["post"])
    def start(self, request):
        application = get_object_or_404(Application, pk=request.data.get("application"), candidate=request.user)
        rnd = get_object_or_404(Round, pk=request.data.get("round"), job=application.job)
        if not rnd.is_assessment:
            raise ValidationError({"detail": "This round is held live, not as a test."})
        attempt = services.start_attempt(rnd, application, bool(request.data.get("consent")))
        attempt.refresh_from_db()
        return Response(self.get_serializer(attempt).data)

    @action(detail=True, methods=["post"])
    def answer(self, request, pk=None):
        answer = services.save_answer(
            self.get_object(), int(request.data.get("question", 0)), request.data.get("selected_options"),
            request.data.get("code"), request.data.get("language"), request.data.get("marked"),
        )
        return Response({"saved_at": answer.updated_at})

    @action(detail=True, methods=["post"], throttle_classes=[RunThrottle])
    def run(self, request, pk=None):
        attempt = self.get_object()
        if not attempt.is_open:
            raise ValidationError({"detail": "This test has already been submitted."})
        question = get_object_or_404(Question, pk=request.data.get("question"), id__in=attempt.question_order)
        language, code = request.data.get("language"), request.data.get("code", "")
        if language not in (question.languages or []):
            raise ValidationError({"detail": "That language isn't allowed for this problem."})
        services.save_answer(attempt, question.id, code=code, language=language)
        samples = [c for c in question.test_cases.all() if c.is_sample]
        if question.kind == QuestionKind.DATABASE:
            results = run_data_against(language, code, question, samples)
            for r, case in zip(results, samples):
                r["input"], r["expected_output"] = case.input, case.expected_output
            return Response({"results": results})
        custom = request.data.get("custom_input")
        if custom is not None:
            result = run_code(language, code, custom, question.time_limit_seconds)
            return Response({"custom": {"status": result.status, "stdout": result.stdout, "stderr": result.stderr,
                                        "time_ms": result.time_ms}})
        results = run_against(language, code, samples, question.time_limit_seconds)
        for r, case in zip(results, samples):
            r["input"], r["expected_output"] = case.input, case.expected_output
        return Response({"results": results})

    @action(detail=True, methods=["post"])
    def submit(self, request, pk=None):
        attempt = services.submit_attempt(self.get_object())
        return Response({"status": attempt.status, "submitted_at": attempt.submitted_at})

    @action(detail=True, methods=["post"])
    def events(self, request, pk=None):
        attempt = self.get_object()
        if not attempt.is_open:
            return Response({"ok": False})
        serializer = ProctorEventSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        event = serializer.save(attempt=attempt)
        return Response({"ok": True, **services.record_event(attempt, event)})



from django.db.models import F
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import mixins, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.response import Response
from rest_framework.throttling import UserRateThrottle
from rest_framework.views import APIView

from apps.applications.models import Application
from apps.core.permissions import IsCandidate, IsHR
from apps.organizations.views import company_of

from . import services
from .models import FLAGGED_KINDS, Attempt, Question, QuestionKind, Round, RoundStatus
from .runner import available_languages, run_against, run_code
from .serializers import (
    CandidateAttemptSerializer, HRAttemptSerializer, HRRoundDetailSerializer, ProctorEventSerializer,
    QuestionSerializer, RoundSerializer,
)


class LanguagesView(APIView):
    def get(self, request):
        return Response(available_languages())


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
                "candidate": {"id": candidate.id, "name": candidate.full_name, "email": candidate.email},
                "attempt_id": attempt.id if attempt else None, "flags": attempt.flag_count if attempt else 0,
            })
        return Response({
            "round": RoundSerializer(rnd, context={"request": request}).data, "threshold": threshold,
            "cutoff_type": cutoff_type, "cutoff_value": cutoff_value, "rows": rows,
            "qualifying": sum(1 for r in rows if r["qualifies"]),
        })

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

    @action(detail=True, methods=["post"])
    def run(self, request, pk=None):
        """Let HR check a reference solution against every test case."""
        question = self.get_object()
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
        custom = request.data.get("custom_input")
        if custom is not None:
            result = run_code(language, code, custom, question.time_limit_seconds)
            return Response({"custom": {"status": result.status, "stdout": result.stdout, "stderr": result.stderr,
                                        "time_ms": result.time_ms}})
        samples = [c for c in question.test_cases.all() if c.is_sample]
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
        if event.kind in FLAGGED_KINDS:
            Attempt.objects.filter(pk=attempt.pk).update(flag_count=F("flag_count") + 1)
        return Response({"ok": True})



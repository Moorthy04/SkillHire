"""Database problems: one definition runs on every engine; SQLite is checked end to end here.

PostgreSQL, MySQL, SQL Server, Oracle and pandas need their sandboxes (runner/), so here they're only checked to be
off, with a clear message, when not configured.
"""

import json
from datetime import timedelta
from types import SimpleNamespace

from django.test import SimpleTestCase, TestCase, override_settings
from django.utils import timezone
from rest_framework.test import APIClient

from apps.accounts.models import Role, User
from apps.assessments import data_runner
from apps.assessments.data_runner import canonical, compare, engine_status, run_data_against, validate_schema
from apps.assessments.models import Question, Round
from apps.jobs.models import Job
from apps.organizations.models import Company, CompanyMember, CompanyRole

PASSWORD = "Str0ng!Passw0rd"
SCHEMA = [
    {"name": "employees", "columns": [
        {"name": "id", "type": "integer"}, {"name": "name", "type": "text"},
        {"name": "salary", "type": "decimal"}, {"name": "dept_id", "type": "integer"},
        {"name": "joined", "type": "date"}, {"name": "active", "type": "boolean"},
    ]},
    {"name": "departments", "columns": [{"name": "id", "type": "integer"}, {"name": "name", "type": "text"}]},
]
DATA = json.dumps({"tables": {
    "employees": [[1, "Asha", "120000.50", 1, "2024-01-10", True], [2, "Ravi", 90000, 1, "2023-05-01", False],
                  [3, "Meena", 150000, 2, "2022-11-20", True], [4, "Joe", None, None, "2025-02-02", True]],
    "departments": [[1, "Engineering"], [2, "Sales"]],
}})
ANSWER = ("SELECT d.name AS department, MAX(e.salary) AS top_salary FROM employees e "
          "JOIN departments d ON d.id = e.dept_id GROUP BY d.name")
EXPECTED = json.dumps({"columns": ["department", "top_salary"], "rows": [["Engineering", "120000.5"], ["Sales", "150000"]]})


def problem(order_matters=False, time_limit=5):
    return SimpleNamespace(schema=SCHEMA, order_matters=order_matters, time_limit_seconds=time_limit)


def case(expected=EXPECTED, data=DATA, id=1):
    return SimpleNamespace(id=id, input=data, expected_output=expected, is_sample=True, weight=1)


class CompareTest(SimpleTestCase):
    def test_values_agree_across_engines(self):
        from datetime import date, datetime
        from decimal import Decimal

        self.assertEqual(canonical(Decimal("100.00")), canonical(100))
        self.assertEqual(canonical(True), canonical(1))
        self.assertEqual(canonical("true"), "1")
        self.assertEqual(canonical(date(2024, 1, 2)), "2024-01-02")
        self.assertEqual(canonical(datetime(2024, 1, 2)), "2024-01-02")  # pandas turns dates into midnight
        self.assertEqual(canonical(1 / 3), canonical(Decimal("0.333333333")))
        self.assertIsNone(canonical(None))

    def test_row_order_only_counts_when_asked(self):
        actual = {"columns": ["a"], "rows": [["2"], ["1"]]}
        expected = {"columns": ["A"], "rows": [[1], [2]]}
        self.assertIsNone(compare(actual, expected, order_matters=False))
        self.assertIn("differ", compare(actual, expected, order_matters=True))

    def test_reports_wrong_columns_and_row_counts(self):
        self.assertIn("columns", compare({"columns": ["x"], "rows": []}, {"columns": ["y"], "rows": []}, False))
        self.assertIn("Expected 1 row", compare({"columns": ["x"], "rows": []}, {"columns": ["x"], "rows": [[1]]}, False))


class SchemaTest(SimpleTestCase):
    def test_accepts_a_portable_schema(self):
        self.assertEqual(validate_schema(SCHEMA), [])

    def test_refuses_names_that_break_an_engine(self):
        bad = [{"name": "order", "columns": [{"name": "id", "type": "integer"}]}]
        self.assertIn("reserved", validate_schema(bad)[0])
        bad = [{"name": "Users Table", "columns": [{"name": "id", "type": "integer"}]}]
        self.assertIn("lowercase", validate_schema(bad)[0])
        bad = [{"name": "people", "columns": [{"name": "id", "type": "uuid"}]}]
        self.assertIn("type", validate_schema(bad)[0])


@override_settings(SQL_POSTGRES_URL="", SQL_MYSQL_URL="", SQL_MSSQL_URL="", SQL_ORACLE_URL="", PANDAS_RUNNER_URL="",
                   JUDGE0_URL="", PISTON_URL="", CODE_RUNNER="auto")
class SQLiteRunTest(SimpleTestCase):
    def run_one(self, query, **kw):
        return run_data_against("sqlite", query, problem(**kw), [case()])[0]

    def test_correct_answer_passes(self):
        result = self.run_one(ANSWER + ";")
        self.assertTrue(result["passed"], result)
        self.assertEqual(json.loads(result["stdout"])["columns"], ["department", "top_salary"])

    def test_wrong_answer_says_why(self):
        result = self.run_one("SELECT name AS department, salary AS top_salary FROM employees")
        self.assertEqual(result["status"], "wrong_answer")
        self.assertIn("Expected 2 rows, got 4", result["stderr"])

    def test_sql_errors_are_reported(self):
        result = self.run_one("SELECT nope FROM employees")
        self.assertEqual(result["status"], "runtime_error")
        self.assertIn("nope", result["stderr"])

    def test_statements_without_results_are_refused(self):
        self.assertIn("didn't return a table", self.run_one("DELETE FROM employees")["stderr"])

    def test_sandbox_refuses_files_and_pragmas(self):
        self.assertEqual(self.run_one("ATTACH DATABASE '/tmp/x.db' AS x")["status"], "runtime_error")
        self.assertEqual(self.run_one("PRAGMA table_info(employees)")["status"], "runtime_error")
        self.assertEqual(self.run_one("SELECT 1; DROP TABLE employees")["status"], "runtime_error")

    def test_runaway_queries_time_out(self):
        query = ("WITH RECURSIVE n(x) AS (SELECT 1 UNION ALL SELECT x + 1 FROM n) "
                 "SELECT x AS department, x AS top_salary FROM n WHERE x < 0")
        result = run_data_against("sqlite", query, problem(time_limit=1), [case()])[0]
        self.assertEqual(result["status"], "time_limit")

    def test_broken_test_data_is_blamed_on_the_test(self):
        result = run_data_against("sqlite", ANSWER, problem(), [case(data='{"tables": {"employees": [[1]]}}')])[0]
        self.assertEqual(result["status"], "error")
        self.assertIn("give exactly 6 values", result["stderr"])

    def test_unconfigured_engines_are_off_with_a_clear_message(self):
        status = engine_status()
        self.assertTrue(status["sqlite"])
        for key in ("postgresql", "mysql", "mssql", "oracle"):
            self.assertFalse(status[key], key)
            result = run_data_against(key, ANSWER, problem(), [case()])[0]
            self.assertEqual(result["status"], "error")
            self.assertIn("isn't available on this server", result["stderr"])

    def test_pandas_needs_its_sandbox_or_local_pandas(self):
        data_runner.Pandas._local = False
        try:
            self.assertFalse(engine_status()["pandas"])
        finally:
            data_runner.Pandas._local = None


@override_settings(CODE_RUNNER="auto", JUDGE0_URL="", PISTON_URL="")
class DatabaseQuestionApiTest(TestCase):
    def setUp(self):
        company = Company.objects.create(name="Acme Labs", domain="acme.com")
        hr = User.objects.create_user("ann@acme.com", PASSWORD, first_name="Ann", role=Role.HR, is_email_verified=True)
        CompanyMember.objects.create(company=company, user=hr, role=CompanyRole.OWNER)
        job = Job.objects.create(company=company, created_by=hr, title="Data Analyst", description="SQL.",
                                 deadline=timezone.now() + timedelta(days=10))
        self.round = Round.objects.create(job=job, order=1, title="SQL test", round_type="test", duration_minutes=30)
        self.client = APIClient()
        token = self.client.post("/api/auth/login/", {"email": "ann@acme.com", "password": PASSWORD}, format="json")
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {token.data['access']}")

    def payload(self, **changes):
        return {"round": self.round.id, "kind": "database", "title": "Top salary", "body": "Highest salary per team.",
                "marks": 10, "languages": ["sqlite", "postgresql", "mysql", "pandas"], "schema": SCHEMA,
                "test_cases": [{"input": DATA, "expected_output": EXPECTED, "is_sample": True, "weight": 1}],
                **changes}

    def test_hr_creates_a_database_problem(self):
        response = self.client.post("/api/hr/questions/", self.payload(), format="json")
        self.assertEqual(response.status_code, 201, response.data)
        question = Question.objects.get()
        self.assertEqual(question.schema[0]["name"], "employees")
        ran = self.client.post(f"/api/hr/questions/{question.id}/run/", {"language": "sqlite", "code": ANSWER},
                               format="json")
        self.assertEqual(ran.data["passed"], 1, ran.data)

    def test_bad_schema_and_test_data_are_refused(self):
        bad = self.client.post("/api/hr/questions/", self.payload(schema=[]), format="json")
        self.assertEqual(bad.status_code, 400)
        bad = self.client.post("/api/hr/questions/", self.payload(test_cases=[
            {"input": "{not json", "expected_output": EXPECTED, "is_sample": True}]), format="json")
        self.assertEqual(bad.status_code, 400)
        bad = self.client.post("/api/hr/questions/", self.payload(languages=["db2"]), format="json")
        self.assertEqual(bad.status_code, 400)

    def test_reference_answer_runs_before_saving(self):
        ran = self.client.post("/api/hr/questions/run-database/", {
            "schema": SCHEMA, "language": "sqlite", "code": ANSWER,
            "test_cases": [{"input": DATA, "expected_output": ""}]}, format="json")
        self.assertEqual(ran.status_code, 200, ran.data)
        self.assertEqual(json.loads(ran.data["results"][0]["stdout"])["rows"][1], ["Sales", "150000"])

    def test_runner_status_lists_every_language_and_engine(self):
        status = self.client.get("/api/runner/").data
        self.assertEqual(len(status["languages"]), 33)
        self.assertEqual(set(status["engines"]), {"mysql", "postgresql", "mssql", "oracle", "sqlite", "pandas"})
        self.assertTrue(status["engines"]["sqlite"])

    def test_candidates_are_offered_only_what_can_run(self):
        from apps.assessments.serializers import CandidateQuestionSerializer

        self.client.post("/api/hr/questions/", self.payload(), format="json")
        question = Question.objects.get()
        offered = CandidateQuestionSerializer(question, context={"runnable": {"sqlite", "python"}}).data["languages"]
        self.assertEqual(offered, ["sqlite"])
        # Nothing runnable: keep every choice so the candidate sees why, rather than an empty picker.
        offered = CandidateQuestionSerializer(question, context={"runnable": set()}).data["languages"]
        self.assertEqual(offered, ["sqlite", "postgresql", "mysql", "pandas"])

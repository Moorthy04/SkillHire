"""End-to-end: company signup → verification → job with rounds → applications → every round → offer."""

import shutil
import tempfile
from datetime import timedelta

from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import TestCase, override_settings
from django.utils import timezone
from rest_framework.test import APIClient

from apps.accounts.models import User
from apps.applications.models import Application

MEDIA = tempfile.mkdtemp(prefix="skillhire-test-media-")
PASSWORD = "Str0ng!Passw0rd"


@override_settings(MEDIA_ROOT=MEDIA, CODE_RUNNER="local")
class HiringFlowTest(TestCase):
    @classmethod
    def tearDownClass(cls):
        super().tearDownClass()
        shutil.rmtree(MEDIA, ignore_errors=True)

    def client_for(self, email, password=PASSWORD):
        client = APIClient()
        response = client.post("/api/auth/login/", {"email": email, "password": password}, format="json")
        self.assertEqual(response.status_code, 200, response.data)
        client.credentials(HTTP_AUTHORIZATION=f"Bearer {response.data['access']}")
        return client

    def ok(self, response, code=200):
        self.assertEqual(response.status_code, code, getattr(response, "data", response))
        return response.data

    def register_candidate(self, email, name, **profile):
        anon = APIClient()
        self.ok(anon.post("/api/auth/register/", {"role": "candidate", "first_name": name, "email": email,
                                                  "password": PASSWORD}, format="json"), 201)
        User.objects.filter(email=email).update(is_email_verified=True)
        client = self.client_for(email)
        resume = SimpleUploadedFile("cv.pdf", b"%PDF-1.4 resume", content_type="application/pdf")
        self.ok(client.patch("/api/profile/", {"resume": resume, "headline": "Engineer", **profile}, format="multipart"))
        return client

    def test_full_pipeline(self):
        anon = APIClient()
        User.objects.create_superuser("admin@skillhire.dev", PASSWORD, first_name="Admin")
        admin = self.client_for("admin@skillhire.dev")

        # Personal email domains are refused for companies.
        bad = anon.post("/api/auth/register/", {"role": "hr", "first_name": "Ann", "email": "ann@gmail.com",
                                               "password": PASSWORD, "company": {"name": "Acme"}}, format="json")
        self.assertEqual(bad.status_code, 400)

        data = self.ok(anon.post("/api/auth/register/", {
            "role": "hr", "first_name": "Ann", "last_name": "Lee", "email": "ann@acme.com", "password": PASSWORD,
            "company": {"name": "Acme Labs", "website": "https://acme.com", "industry": "Software"},
        }, format="json"), 201)
        self.assertEqual(data["user"]["company"]["status"], "pending")
        User.objects.filter(email="ann@acme.com").update(is_email_verified=True)
        hr = self.client_for("ann@acme.com")

        job = self.ok(hr.post("/api/hr/jobs/", {
            "title": "Backend Engineer", "description": "Build APIs.", "location": "Chennai",
            "deadline": (timezone.now() + timedelta(days=10)).isoformat(), "salary_min": 800000,
            "salary_max": 1200000, "skills": ["Python", "Django"],
            "form_fields": [{"label": "Notice period", "field_type": "select", "options": ["Immediate", "30 days"]},
                            {"label": "Why Acme?", "field_type": "textarea", "required": False}],
        }, format="json"), 201)
        self.assertEqual([f["key"] for f in job["form_fields"]], ["notice-period", "why-acme"])

        r1 = self.ok(hr.post("/api/hr/rounds/", {"job": job["id"], "title": "Aptitude", "round_type": "aptitude",
                                                 "duration_minutes": 30, "cutoff_type": "score", "cutoff_value": 50},
                             format="json"), 201)
        for text, correct in [("2+2?", "b"), ("3*3?", "c")]:
            self.ok(hr.post("/api/hr/questions/", {
                "round": r1["id"], "kind": "mcq_single", "body": text, "marks": 5,
                "options": [{"id": "a", "text": "1"}, {"id": "b", "text": "4"}, {"id": "c", "text": "9"}],
                "correct_options": [correct]}, format="json"), 201)
        r2 = self.ok(hr.post("/api/hr/rounds/", {"job": job["id"], "title": "Coding", "round_type": "coding",
                                                 "duration_minutes": 60, "cutoff_type": "top_n", "cutoff_value": 1},
                             format="json"), 201)
        coding = self.ok(hr.post("/api/hr/questions/", {
            "round": r2["id"], "kind": "coding", "title": "Sum", "body": "Print a+b", "marks": 10,
            "languages": ["python"], "test_cases": [{"input": "1 2", "expected_output": "3", "is_sample": True},
                                                    {"input": "5 7", "expected_output": "12"}]}, format="json"), 201)
        r3 = self.ok(hr.post("/api/hr/rounds/", {"job": job["id"], "title": "Interview", "round_type": "interview",
                                                 "cutoff_type": "score", "cutoff_value": 60}, format="json"), 201)
        self.assertEqual((r1["order"], r2["order"], r3["order"]), (1, 2, 3))

        # Unverified companies can't publish.
        self.assertEqual(hr.post(f"/api/hr/jobs/{job['id']}/publish/").status_code, 403)
        company_id = data["user"]["company"]["id"]
        self.ok(admin.post(f"/api/admin/companies/{company_id}/verify/", {"status": "verified"}, format="json"))
        self.ok(hr.post(f"/api/hr/jobs/{job['id']}/publish/"))

        alice = self.register_candidate("alice@mail.com", "Alice")
        bob = self.register_candidate("bob@mail.com", "Bob")
        cara = self.register_candidate("cara@mail.com", "Cara")
        apps = {}
        for name, client in [("alice", alice), ("bob", bob), ("cara", cara)]:
            missing = client.post("/api/applications/", {"job": job["id"], "form_data": "{}"}, format="multipart")
            self.assertEqual(missing.status_code, 400)
            apps[name] = self.ok(client.post("/api/applications/", {
                "job": job["id"], "form_data": '{"notice-period": "Immediate"}'}, format="multipart"), 201)["id"]
        self.assertEqual(alice.post("/api/applications/", {"job": job["id"], "form_data": "{}"}, format="multipart")
                         .status_code, 400)

        # Round 1: aptitude.
        self.assertEqual(hr.post(f"/api/hr/rounds/{r1['id']}/start/").status_code, 400)  # no window yet
        now = timezone.now()
        self.ok(hr.patch(f"/api/hr/rounds/{r1['id']}/", {"opens_at": (now - timedelta(minutes=1)).isoformat(),
                                                         "closes_at": (now + timedelta(hours=2)).isoformat()},
                         format="json"))
        self.assertEqual(self.ok(hr.post(f"/api/hr/rounds/{r1['id']}/start/"))["invited"], 3)

        def take(client, application_id, round_id, picks):
            attempt = self.ok(client.post("/api/attempts/start/", {"application": application_id, "round": round_id,
                                                                   "consent": True}, format="json"))
            self.assertNotIn("correct_options", attempt["questions"][0])
            for q in attempt["questions"]:
                answer = picks(q)
                self.ok(client.post(f"/api/attempts/{attempt['id']}/answer/", {"question": q["id"], **answer},
                                    format="json"))
            self.ok(client.post(f"/api/attempts/{attempt['id']}/events/", {"kind": "tab_hidden"}, format="json"))
            self.ok(client.post(f"/api/attempts/{attempt['id']}/submit/"))

        right = {"2+2?": "b", "3*3?": "c"}
        take(alice, apps["alice"], r1["id"], lambda q: {"selected_options": [right[q["body"]]]})
        take(bob, apps["bob"], r1["id"], lambda q: {"selected_options": [right[q["body"]] if q["body"] == "2+2?" else "a"]})
        # Cara never shows up.

        ranking = self.ok(hr.get(f"/api/hr/rounds/{r1['id']}/ranking/"))
        self.assertEqual(ranking["qualifying"], 2)
        stricter = self.ok(hr.get(f"/api/hr/rounds/{r1['id']}/ranking/?cutoff_type=score&cutoff_value=80"))
        self.assertEqual(stricter["qualifying"], 1)
        self.assertEqual(self.ok(hr.post(f"/api/hr/rounds/{r1['id']}/finalize/"))["qualified"], 2)
        self.assertEqual(Application.objects.get(pk=apps["cara"]).status, "not_qualified")

        # Candidates see qualified / not qualified, never scores.
        detail = self.ok(alice.get(f"/api/applications/{apps['alice']}/"))
        self.assertEqual(detail["rounds"][0]["label"], "Qualified")
        self.assertNotIn("score", detail["rounds"][0])

        # Round 2: coding, top 1 qualifies.
        self.ok(hr.patch(f"/api/hr/rounds/{r2['id']}/", {"opens_at": (now - timedelta(minutes=1)).isoformat(),
                                                         "closes_at": (now + timedelta(hours=2)).isoformat()},
                         format="json"))
        self.assertEqual(self.ok(hr.post(f"/api/hr/rounds/{r2['id']}/start/"))["invited"], 2)
        good = "a, b = map(int, input().split())\nprint(a + b)\n"
        bad = "a, b = map(int, input().split())\nprint(3)\n"
        attempt = self.ok(alice.post("/api/attempts/start/", {"application": apps["alice"], "round": r2["id"],
                                                              "consent": True}, format="json"))
        run = self.ok(alice.post(f"/api/attempts/{attempt['id']}/run/", {"question": coding["id"], "language": "python",
                                                                        "code": good}, format="json"))
        self.assertTrue(run["results"][0]["passed"], run)
        self.ok(alice.post(f"/api/attempts/{attempt['id']}/submit/"))
        attempt = self.ok(bob.post("/api/attempts/start/", {"application": apps["bob"], "round": r2["id"],
                                                            "consent": True}, format="json"))
        self.ok(bob.post(f"/api/attempts/{attempt['id']}/answer/", {"question": coding["id"], "language": "python",
                                                                   "code": bad}, format="json"))
        self.ok(bob.post(f"/api/attempts/{attempt['id']}/submit/"))
        ranking = self.ok(hr.get(f"/api/hr/rounds/{r2['id']}/ranking/"))
        top = ranking["rows"][0]
        self.assertEqual((top["candidate"]["name"], float(top["percentage"])), ("Alice", 100.0))
        # HR overrides the cutoff to also pass Bob.
        bob_row = next(r for r in ranking["rows"] if r["candidate"]["name"] == "Bob")
        self.assertEqual(float(bob_row["percentage"]), 50.0)
        self.assertEqual(self.ok(hr.post(f"/api/hr/rounds/{r2['id']}/finalize/",
                                         {"overrides": {str(bob_row["progress_id"]): True}}, format="json"))["qualified"], 2)

        # Round 3: interview over video, scored with the rubric.
        self.ok(hr.post(f"/api/hr/rounds/{r3['id']}/start/"))
        me = self.ok(hr.get("/api/auth/me/"))
        self.assertEqual(self.ok(hr.post("/api/hr/sessions/bulk/", {
            "round": r3["id"], "start_at": (now + timedelta(days=1)).isoformat(), "duration_minutes": 30,
            "gap_minutes": 10, "interviewer": me["id"]}, format="json"))["created"], 2)
        sessions = self.ok(hr.get(f"/api/hr/sessions/?round={r3['id']}"))["results"]
        self.assertEqual(len(sessions), 2)
        alice_session = next(s for s in sessions if s["candidate"]["name"] == "Alice")
        bob_session = next(s for s in sessions if s["candidate"]["name"] == "Bob")
        self.assertEqual(hr.post(f"/api/hr/rounds/{r3['id']}/finalize/").status_code, 400)  # scorecards missing
        self.ok(hr.post(f"/api/hr/sessions/{alice_session['id']}/scorecard/", {
            "scores": [{"name": "Problem solving", "score": 9}, {"name": "Code quality", "score": 8},
                       {"name": "Communication", "score": 9}], "recommendation": "strong_yes"}, format="json"))
        self.ok(hr.post(f"/api/hr/sessions/{bob_session['id']}/no_show/"))
        self.ok(hr.post(f"/api/hr/rounds/{r3['id']}/finalize/"))
        self.assertEqual(Application.objects.get(pk=apps["alice"]).status, "final_review")

        # Final decision and offer.
        self.ok(hr.post(f"/api/hr/applications/{apps['alice']}/decide/", {"decision": "selected"}, format="json"))
        offer = self.ok(hr.post("/api/hr/offers/", {
            "application": apps["alice"], "ctc": 1100000, "joining_date": str(timezone.localdate() + timedelta(days=30)),
            "respond_by": str(timezone.localdate() + timedelta(days=7)), "signatory_name": "Ann Lee"}, format="json"), 201)
        self.assertIn("INR 11,00,000", offer["body"])
        self.assertIn("Alice", offer["body"])
        self.ok(hr.post(f"/api/hr/offers/{offer['id']}/send/"))
        mine = self.ok(alice.get(f"/api/offers/{offer['id']}/"))
        self.assertTrue(mine["pdf"])
        self.ok(alice.post(f"/api/offers/{offer['id']}/accept/"))
        self.assertEqual(Application.objects.get(pk=apps["alice"]).status, "hired")
        self.assertTrue(self.ok(alice.get("/api/notifications/unread_count/"))["count"] > 3)

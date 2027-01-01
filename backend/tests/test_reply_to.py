"""Candidate emails come from SkillHire, and replies reach the company's hiring inbox or the recruiter."""

from datetime import timedelta

from django.core import mail
from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient

from apps.accounts.models import Role, User
from apps.jobs.models import Job
from apps.notifications.services import notify, reply_to_for
from apps.organizations.models import Company, CompanyMember, CompanyRole

PASSWORD = "Str0ng!Passw0rd"


class ReplyToTest(TestCase):
    def setUp(self):
        self.company = Company.objects.create(name="Acme Labs", domain="acme.com")
        self.owner = self.member("ann@acme.com", "Ann", CompanyRole.OWNER)
        self.recruiter = self.member("raj@acme.com", "Raj", CompanyRole.RECRUITER)
        self.job = Job.objects.create(company=self.company, created_by=self.owner, title="Backend Engineer",
                                      description="Build APIs.", deadline=timezone.now() + timedelta(days=10))
        self.candidate = User.objects.create_user("cara@mail.com", PASSWORD, first_name="Cara", role=Role.CANDIDATE)

    def member(self, email, first, role):
        user = User.objects.create_user(email, PASSWORD, first_name=first, last_name="Lee", role=Role.HR,
                                        is_email_verified=True)
        CompanyMember.objects.create(company=self.company, user=user, role=role)
        return user

    def test_recruiter_who_acted_gets_replies(self):
        self.assertEqual(reply_to_for(self.job, self.recruiter), ["Raj Lee <raj@acme.com>"])

    def test_falls_back_to_job_poster_for_automatic_emails(self):
        self.assertEqual(reply_to_for(self.job), ["Ann Lee <ann@acme.com>"])

    def test_people_outside_the_company_never_get_replies(self):
        admin = User.objects.create_superuser("admin@skillhire.dev", PASSWORD, first_name="Admin")
        self.assertEqual(reply_to_for(self.job, admin), ["Ann Lee <ann@acme.com>"])
        self.assertEqual(reply_to_for(self.job, self.candidate), ["Ann Lee <ann@acme.com>"])
        self.job.created_by = None
        self.assertEqual(reply_to_for(self.job, admin), [])

    def test_hiring_inbox_wins_when_set(self):
        self.company.hiring_email = "careers@acme.com"
        self.assertEqual(reply_to_for(self.job, self.recruiter), ["Acme Labs <careers@acme.com>"])

    def test_email_is_from_skillhire_with_reply_to(self):
        notify(self.candidate, "offer", "Your offer", "Congratulations", "/offers/1",
               reply_to=reply_to_for(self.job, self.recruiter))
        message = mail.outbox[-1]
        self.assertEqual(message.to, ["cara@mail.com"])
        self.assertNotIn("acme.com", message.from_email)
        self.assertEqual(message.reply_to, ["Raj Lee <raj@acme.com>"])

    def test_system_emails_stay_no_reply(self):
        notify(self.candidate, "round_reminder", "Due soon", "Start the test")
        self.assertEqual(mail.outbox[-1].reply_to, [])

    def test_hiring_inbox_must_be_on_company_domain(self):
        client = APIClient()
        login = client.post("/api/auth/login/", {"email": "ann@acme.com", "password": PASSWORD}, format="json")
        client.credentials(HTTP_AUTHORIZATION=f"Bearer {login.data['access']}")
        bad = client.patch("/api/company/", {"hiring_email": "jobs@gmail.com"}, format="json")
        self.assertEqual(bad.status_code, 400)
        self.assertIn("hiring_email", bad.data["errors"])
        for address in ("Careers@Acme.com", "jobs@mail.acme.com", ""):
            ok = client.patch("/api/company/", {"hiring_email": address}, format="json")
            self.assertEqual(ok.status_code, 200, ok.data)
            self.assertEqual(ok.data["hiring_email"], address.lower())

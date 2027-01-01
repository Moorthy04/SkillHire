"""Fill a development database with a realistic, clickable demo.

    python manage.py seed_demo            # adds demo data (safe to run again)
    python manage.py seed_demo --reset    # wipes the database first

Every job tells a story at a different stage, with timestamps spread over the past weeks:
Backend Engineer has a test running now, Graduate Software Engineer has applicants waiting,
the intern job has interviews booked for tomorrow, Product Designer is down to a final decision
with one offer out, and Developer Advocate closed with a hire.
"""

import json
import io
from contextlib import contextmanager
from datetime import datetime, time, timedelta
from decimal import Decimal
from unittest import mock

from django.core.files.base import ContentFile
from django.core.management import call_command
from django.core.management.base import BaseCommand
from django.db import transaction
from django.test.utils import override_settings
from django.utils import timezone
from reportlab.lib.pagesizes import A4
from reportlab.pdfgen import canvas

from apps.accounts.models import CandidateProfile, Role, User
from apps.applications.models import ApplicationStatus, ProgressStatus, RoundProgress
from apps.applications.services import change_status, decide, submit_application
from apps.assessments import services as pipeline
from apps.assessments.models import Question, QuestionKind, Round, ScheduleMode, TestCase
from apps.interviews.models import LiveSession, SessionStatus
from apps.interviews.views import _announce as announce_session
from apps.jobs.models import ApplicationField, Job, JobStatus
from apps.notifications.models import Notification
from apps.notifications.services import notify, notify_many
from apps.offers.letters import build_pdf, render_body
from apps.offers.models import DEFAULT_TEMPLATE, Offer, OfferStatus, OfferTemplate
from apps.organizations.models import Company, CompanyMember, CompanyRole, VerificationStatus

PASSWORD = "SkillHire@2026"

APTITUDE = [
    ("A train 240 m long passes a pole in 12 seconds. What is its speed?", ["20 m/s", "18 m/s", "24 m/s", "12 m/s"], 0),
    ("If 6 workers finish a job in 10 days, how many days do 4 workers need?", ["12", "15", "16", "20"], 1),
    ("What comes next: 2, 6, 12, 20, 30, ?", ["40", "42", "44", "36"], 1),
    ("A price rises 20% and then falls 20%. The net change is:", ["0%", "4% loss", "4% gain", "2% loss"], 1),
    ("All roses are flowers. Some flowers fade quickly. Therefore:", [
        "All roses fade quickly", "Some roses fade quickly", "No conclusion follows", "No roses fade quickly"], 2),
    ("A shop sells a bag for ₹1,200 at a 25% profit. What did it cost the shop?", ["₹900", "₹960", "₹1,000", "₹1,050"], 1),
    ("Find the odd one out: 3, 5, 11, 14, 17, 21", ["11", "14", "17", "21"], 1),
    ("A can finish a task in 8 hours and B in 12. Working together, they need:", [
        "4.8 hours", "5 hours", "6 hours", "10 hours"], 0),
    ("If CODE is written as DPEF, how is HIRE written?", ["IJSF", "IJRF", "GHQD", "IKSF"], 0),
    ("The average of five numbers is 18. If one number is removed, the average becomes 16. The removed number is:", [
        "22", "24", "26", "28"], 2),
    ("A clock shows 3:15. What is the angle between the hands?", ["0°", "7.5°", "15°", "22.5°"], 1),
    ("Simple interest on ₹5,000 at 8% a year for 3 years is:", ["₹1,000", "₹1,200", "₹1,250", "₹1,400"], 1),
    ("Pointing to a man, Asha says, 'His mother is my mother's only daughter.' The man is Asha's:", [
        "Brother", "Son", "Nephew", "Father"], 1),
    ("What comes next: Z, X, U, Q, ?", ["L", "M", "K", "N"], 0),
    ("Two numbers are in the ratio 3:5 and their sum is 64. The larger number is:", ["24", "36", "40", "45"], 2),
    ("A car travels 60 km at 30 km/h and 60 km at 60 km/h. Its average speed is:", [
        "40 km/h", "45 km/h", "48 km/h", "50 km/h"], 0),
    ("Statements: No cat is a dog. All dogs are pets. Which conclusion follows?", [
        "No cat is a pet", "Some pets are not cats", "All pets are dogs", "Some cats are pets"], 1),
    ("How many squares are on a standard chessboard, counting every size?", ["64", "128", "204", "256"], 2),
    ("A sum doubles in 5 years at simple interest. The yearly rate is:", ["10%", "15%", "20%", "25%"], 2),
    ("If today is Wednesday, what day will it be 45 days from now?", ["Friday", "Saturday", "Sunday", "Thursday"], 0),
]

TECH_MCQ = [
    ("Which HTTP status code means the resource was created?", ["200", "201", "204", "302"], [1]),
    ("Which of these are immutable in Python?", ["list", "tuple", "str", "dict"], [1, 2]),
    ("What does a database index mainly speed up?", ["Writes", "Reads that filter or sort", "Backups", "Joins only"], [1]),
    ("In Django, which method runs inside a transaction automatically?", [
        "None by default", "Every view", "Only admin views", "Only GET requests"], [0]),
    ("Time complexity of binary search on a sorted array?", ["O(n)", "O(log n)", "O(n log n)", "O(1)"], [1]),
]

# A database problem: the same tables and answer on MySQL, PostgreSQL, SQL Server, Oracle, SQLite and pandas.
SQL_PROBLEM = {
    "title": "Top Earner per Department",
    "body": "Find the highest-paid employee in each department.\n\n"
            "Return department (the department's name), employee (the employee's name) and salary. "
            "If two people share the top salary, return both. Departments with no employees are left out.",
    "schema": [
        {"name": "departments", "columns": [{"name": "id", "type": "integer"}, {"name": "name", "type": "text"}]},
        {"name": "employees", "columns": [
            {"name": "id", "type": "integer"}, {"name": "name", "type": "text"},
            {"name": "salary", "type": "decimal"}, {"name": "department_id", "type": "integer"},
        ]},
    ],
    # (departments, employees, expected rows, shown to candidates)
    "cases": [
        ([[1, "Engineering"], [2, "Sales"]],
         [[1, "Asha", 95000, 1], [2, "Ravi", 120000, 1], [3, "Meena", 70000, 2], [4, "Joe", 88000, 2]],
         [["Engineering", "Ravi", "120000"], ["Sales", "Joe", "88000"]], True),
        ([[1, "Engineering"], [2, "Sales"], [3, "Legal"]],
         [[1, "Asha", 120000, 1], [2, "Ravi", 120000, 1], [3, "Meena", 91000.5, 2]],
         [["Engineering", "Asha", "120000"], ["Engineering", "Ravi", "120000"], ["Sales", "Meena", "91000.5"]], False),
        ([[1, "Support"]], [], [], False),
    ],
}

CODING = [
    {
        "title": "Two Sum Count",
        "body": "Given n integers and a target t, print how many pairs (i < j) add up to t.\n\n"
                "Input: first line n and t, second line the n integers.\nOutput: one integer.",
        "cases": [("4 6\n1 5 3 3", "2", True), ("5 10\n5 5 5 5 5", "10", False), ("3 100\n1 2 3", "0", False)],
        "starter": {
            "python": "n, t = map(int, input().split())\nnums = list(map(int, input().split()))\n\n# Your code here\n",
            "javascript": "const lines = require('fs').readFileSync(0, 'utf8').trim().split('\\n');\nconst [n, t] = lines[0].split(' ').map(Number);\nconst nums = lines[1].split(' ').map(Number);\n\n// Your code here\n",
        },
    },
    {
        "title": "Balanced Brackets",
        "body": "Read a string of brackets ()[]{} and print YES if it is balanced, otherwise NO.",
        "cases": [("([]{})", "YES", True), ("([)]", "NO", True), ("((((", "NO", False), ("{[()()]}", "YES", False)],
        "starter": {
            "python": "s = input().strip()\n\n# Your code here\n",
            "javascript": "const s = require('fs').readFileSync(0, 'utf8').trim();\n\n// Your code here\n",
        },
    },
]


INTERVIEW_RUBRIC = [{"name": "Role knowledge", "max": 10}, {"name": "Problem solving", "max": 10},
                    {"name": "Communication", "max": 10}]

INTERVIEW_GUIDE = ("Open with a project they're proud of and dig into the decisions behind it.\n"
                   "Ask how they'd design a rate limiter for a public API.\n"
                   "Leave ten minutes for their questions.")

# key: first, last, headline, city, years of experience, skills, school, degree, graduation year, current job
CANDIDATES = {
    "riya": ("Riya", "Sharma", "Backend developer · Python, Django", "Chennai", 2.5,
             ["Python", "Django", "PostgreSQL", "Docker", "Redis"], "Anna University", "B.E. Computer Science", 2021,
             ("Northwind Payments", "Software Engineer II")),
    "vikram": ("Vikram", "Nair", "Software engineer at a fintech startup", "Kochi", 3, ["Python", "FastAPI", "AWS"],
               "NIT Calicut", "B.Tech Computer Science", 2021, ("Ledgerly", "Software Engineer")),
    "sara": ("Sara", "Khan", "Full-stack engineer", "Hyderabad", 1.5, ["Django", "React", "TypeScript"],
             "Osmania University", "B.E. Information Technology", 2023, ("Brightpath Learning", "Full-stack Engineer")),
    "dev": ("Dev", "Patel", "Backend engineer · Go and Python", "Ahmedabad", 4, ["Go", "Python", "Redis"],
            "Nirma University", "B.Tech Computer Engineering", 2020, ("Cargoline", "Senior Backend Engineer")),
    "karthik": ("Karthik", "S", "Computer science graduate, 2026", "Coimbatore", 0, ["Java", "SQL", "Data structures"],
                "PSG College of Technology", "B.E. Computer Science", 2026, None),
    "ananya": ("Ananya", "R", "Junior Java developer", "Coimbatore", 1, ["Java", "Spring Boot", "SQL", "React"],
               "Kumaraguru College of Technology", "B.Tech Information Technology", 2025, ("Tessel Software", "Associate Engineer")),
    "meera": ("Meera", "Pillai", "Final-year IT student", "Thiruvananthapuram", 0, ["C++", "Python", "SQL"],
              "College of Engineering Trivandrum", "B.Tech Information Technology", 2027, None),
    "rahul": ("Rahul", "Verma", "Computer science graduate, 2026", "Pune", 0, ["Java", "Data structures", "Git"],
              "College of Engineering Pune", "B.Tech Computer Engineering", 2026, None),
    "nisha": ("Nisha", "Gupta", "Aspiring backend engineer", "Delhi", 0, ["Python", "Flask", "SQL"],
              "Delhi Technological University", "B.Tech Software Engineering", 2026, None),
    "isha": ("Isha", "Menon", "Design-minded frontend developer", "Kochi", 0, ["React", "TypeScript", "CSS", "Figma"],
             "Model Engineering College", "B.Tech Computer Science", 2027, None),
    "aditya": ("Aditya", "Rao", "Third-year CSE student", "Bengaluru", 0, ["JavaScript", "React", "Tailwind CSS"],
               "RV College of Engineering", "B.E. Computer Science", 2028, None),
    "kavya": ("Kavya", "Reddy", "Frontend developer and open-source contributor", "Hyderabad", 0,
              ["Vue", "JavaScript", "CSS"], "IIIT Hyderabad", "B.Tech Computer Science", 2027, None),
    "rohan": ("Rohan", "Das", "Second-year CSE student", "Kolkata", 0, ["HTML", "CSS", "JavaScript"],
              "Jadavpur University", "B.E. Computer Science", 2029, None),
    "priya": ("Priya", "Raman", "Product designer · design systems", "Chennai", 4,
              ["Figma", "Design systems", "Prototyping", "User research"], "National Institute of Design",
              "B.Des Interaction Design", 2021, ("Mosaic Health", "Senior Product Designer")),
    "neha": ("Neha", "Kapoor", "Product designer at a SaaS startup", "Mumbai", 3,
             ["Figma", "Interaction design", "Usability testing"], "MIT Institute of Design", "B.Des User Experience",
             2022, ("Tallyfy", "Product Designer")),
    "arnav": ("Arnav", "Bose", "UX designer", "Kolkata", 2.5, ["Figma", "Wireframing", "Framer"],
              "Srishti Institute", "B.Des Human-Centred Design", 2023, ("Pixelcraft Studio", "UX Designer")),
    "tanvi": ("Tanvi", "Joshi", "Visual designer", "Pune", 2, ["Illustrator", "Figma", "Branding"],
              "Symbiosis Institute of Design", "B.Des Communication Design", 2023, ("Northstar Creative", "Visual Designer")),
    "farah": ("Farah", "Siddiqui", "Developer advocate · Python and APIs", "Bengaluru", 5,
              ["Public speaking", "Python", "Technical writing"], "BITS Pilani", "B.E. Computer Science", 2019,
              ("Hashbridge", "Developer Advocate")),
    "kabir": ("Kabir", "Malhotra", "Developer relations engineer", "Gurugram", 3, ["JavaScript", "Content", "Community"],
              "Manipal Institute of Technology", "B.Tech Computer Science", 2021, ("Streamline", "DevRel Engineer")),
    "leo": ("Leo", "Fernandes", "Software engineer and meetup organiser", "Goa", 2, ["Node.js", "Writing", "Speaking"],
            "Goa College of Engineering", "B.E. Computer Engineering", 2022, ("Coastline Apps", "Software Engineer")),
}

# Riya is the candidate most people sign in as, so her profile reads like a real one.
PROFILES = {
    "riya": {
        "about": "I build backend systems that stay calm in production: clear data models, honest metrics and "
                 "runbooks written before the incident. Lately I've been deep in Postgres performance and "
                 "event-driven billing.",
        "links": ["https://github.com/riyasharma", "https://linkedin.com/in/riyasharma",
                  "https://leetcode.com/u/riyasharma", "https://riyasharma.dev"],
        "featured": [
            {"title": "pg-invoice-bench", "url": "https://github.com/riyasharma/pg-invoice-bench",
             "summary": "Benchmarks for batching three million invoices a month through Postgres."},
            {"title": "LeetCode profile", "url": "https://leetcode.com/u/riyasharma",
             "summary": "640 problems solved · Knight badge · contest rating 1,986."},
            {"title": "Runbooks before incidents", "url": "https://riyasharma.dev/writing/runbooks",
             "summary": "A talk from PyCon India on writing the runbook first."},
        ],
        "achievements": [
            {"kind": "certification", "title": "AWS Certified Solutions Architect – Associate",
             "issuer": "Amazon Web Services", "date": "2025-03", "url": "https://aws.amazon.com/verification",
             "summary": ""},
            {"kind": "competition", "title": "Knight, LeetCode weekly contests", "issuer": "LeetCode",
             "date": "2024-11", "url": "", "summary": "Top 5% of contest ratings worldwide."},
            {"kind": "award", "title": "Spot award for the billing migration", "issuer": "Northwind Payments",
             "date": "2024-08", "url": "",
             "summary": "Moved every invoice to the new ledger with zero downtime and no missed sends."},
            {"kind": "publication", "title": "Runbooks before incidents", "issuer": "PyCon India",
             "date": "2023-09", "url": "https://riyasharma.dev/writing/runbooks", "summary": ""},
        ],
        "experience": [
            {"company": "Northwind Payments", "title": "Software Engineer II", "start": "2024", "end": "Present",
             "summary": "Own the invoicing service (Django, Celery, Postgres), which sends three million invoices a month."},
            {"company": "Acme Corp", "title": "Software Engineer", "start": "2021", "end": "2023",
             "summary": "Built internal APIs and cut the slowest finance report from 40 seconds to 2."},
        ],
        "education": [{"school": "Anna University", "degree": "B.E. Computer Science", "start": "2017", "end": "2021",
                       "score": "8.6 CGPA"}],
    },
}

BACKEND_ANSWERS = {
    "riya": ("30 days", 1450000, "An invoicing service that sends three million invoices a month."),
    "vikram": ("60+ days", 1800000, "A ledger that reconciles card payments in real time."),
    "sara": ("15 days", 900000, "A timetable app my college still uses, built with Django and React."),
    "dev": ("Immediate", 2000000, "A job scheduler in Go that replaced a fleet of cron boxes."),
}

DESIGN_RUBRIC = [{"name": "Craft", "max": 10}, {"name": "Product thinking", "max": 10},
                 {"name": "Communication", "max": 10}]

TALK_RUBRIC = [{"name": "Clarity", "max": 10}, {"name": "Technical depth", "max": 10},
               {"name": "Audience", "max": 10}]


def resume_pdf(name, headline):
    buffer = io.BytesIO()
    pdf = canvas.Canvas(buffer, pagesize=A4)
    pdf.setFont("Helvetica-Bold", 20)
    pdf.drawString(60, 780, name)
    pdf.setFont("Helvetica", 12)
    pdf.drawString(60, 758, headline)
    pdf.drawString(60, 720, "Demo résumé generated by SkillHire seed data.")
    pdf.save()
    return ContentFile(buffer.getvalue(), name=f"{name.lower().replace(' ', '-')}-resume.pdf")


@contextmanager
def moment(when):
    """Run seed steps as if the clock read `when`, so every timestamp tells a believable story."""
    with mock.patch("django.utils.timezone.now", return_value=when):
        yield


class Command(BaseCommand):
    help = "Create demo companies, jobs and candidates, with hiring activity at every stage."

    def add_arguments(self, parser):
        parser.add_argument("--reset", action="store_true", help="Flush the database first")

    def handle(self, *args, reset=False, **options):
        if reset:
            call_command("flush", interactive=False, verbosity=0)
        if User.objects.filter(email="admin@skillhire.dev").exists():
            self.stdout.write(self.style.WARNING("Demo data already exists. Use --reset to start over."))
            return
        # Seed data shouldn't spray dozens of emails into the console.
        with override_settings(EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend"), transaction.atomic():
            self.build()
        self.stdout.write(self.style.SUCCESS("Demo ready. Every account uses the password: " + PASSWORD))
        for email, what in [
            ("admin@skillhire.dev", "Super Admin"),
            ("maya@lumenlabs.io", "HR owner, Lumen Labs (verified)"),
            ("arjun@lumenlabs.io", "Interviewer, Lumen Labs"),
            ("lena@orbitsystems.com", "HR, Orbit Systems (awaiting verification)"),
            ("riya@example.com", "Candidate with an open aptitude test"),
            ("ananya@example.com", "Candidate with an interview tomorrow"),
            ("priya@example.com", "Candidate with an offer to answer"),
            ("karthik@example.com", "Fresh graduate candidate"),
        ]:
            self.stdout.write(f"  {email:<28} {what}")

    # ---------- The story ----------

    def build(self):
        self.now = timezone.now()
        with moment(self.ago(days=120)):
            self.lumen_labs()
        with moment(self.ago(days=40)):
            self.people = {key: self.candidate(i, key, *row) for i, (key, row) in enumerate(CANDIDATES.items())}
        # Job ids and round ids follow this order; the backend test stays round 1 for riya.
        self.backend_job()
        self.graduate_job()
        self.intern_job()
        with moment(self.ago(days=1)):
            self.draft_job()
        self.designer_job()
        self.advocate_job()
        with moment(self.ago(days=2)):
            self.orbit_systems()
        self.kestrel_mobility()
        # Anything older than a day has been seen already.
        Notification.objects.filter(created_at__lt=self.ago(days=1)).update(is_read=True)

    def lumen_labs(self):
        self.admin = User.objects.create_superuser("admin@skillhire.dev", PASSWORD, first_name="Asha",
                                                   last_name="Admin")
        self.lumen = Company.objects.create(
            name="Lumen Labs", domain="lumenlabs.io", website="https://lumenlabs.io", industry="Software",
            size="201-500", registration_number="U72900TN2019PTC123456", city="Chennai", state="Tamil Nadu",
            about="Lumen Labs builds developer tools used by 2 million engineers. We care about craft, kindness "
                  "and shipping things that last.",
        )
        self.lumen.set_verification(VerificationStatus.VERIFIED, self.admin)
        self.maya = self.user("maya@lumenlabs.io", "Maya", "Iyer", Role.HR, phone="+91 98400 11111",
                              title="Head of Talent", location="Chennai", linkedin_url="https://linkedin.com/in/maya-iyer",
                              bio="I lead hiring at Lumen Labs. Fair, quick processes and a clear answer for every "
                                  "candidate, whatever the outcome.")
        self.arjun = self.user("arjun@lumenlabs.io", "Arjun", "Mehta", Role.HR, phone="+91 98400 22222",
                               title="Engineering Manager", location="Chennai",
                               linkedin_url="https://linkedin.com/in/arjun-mehta",
                               bio="I run the platform team and sit in on most of our technical interviews.")
        CompanyMember.objects.create(company=self.lumen, user=self.maya, role=CompanyRole.OWNER)
        CompanyMember.objects.create(company=self.lumen, user=self.arjun, role=CompanyRole.INTERVIEWER)
        self.template = OfferTemplate.objects.create(company=self.lumen, name="Standard offer", body=DEFAULT_TEMPLATE,
                                                     is_default=True)

    def orbit_systems(self):
        orbit = Company.objects.create(name="Orbit Systems", domain="orbitsystems.com",
                                       website="https://orbitsystems.com", industry="Fintech", size="51-200",
                                       registration_number="U65999KA2021PTC654321", city="Bengaluru",
                                       state="Karnataka")
        lena = self.user("lena@orbitsystems.com", "Lena", "Dsouza", Role.HR, title="Co-founder", location="Bengaluru")
        CompanyMember.objects.create(company=orbit, user=lena, role=CompanyRole.OWNER)

    def kestrel_mobility(self):
        """A second hiring company, so candidates have more than one place to apply."""
        with moment(self.ago(days=90)):
            kestrel = Company.objects.create(
                name="Kestrel Mobility", domain="kestrelmobility.in", website="https://kestrelmobility.in",
                industry="Electric mobility", size="51-200", registration_number="U34100MH2020PTC345678",
                city="Pune", state="Maharashtra",
                about="Kestrel builds the software that runs electric delivery fleets across 40 Indian cities.",
            )
            kestrel.set_verification(VerificationStatus.VERIFIED, self.admin)
            neel = self.user("neel@kestrelmobility.in", "Neel", "Kapoor", Role.HR, title="Talent Partner",
                             location="Pune")
            CompanyMember.objects.create(company=kestrel, user=neel, role=CompanyRole.OWNER)
        openings = [
            (4, "iOS Engineer", dict(
                department="Driver app", location="Pune", work_mode="hybrid", salary_min=1800000,
                salary_max=2800000, experience_min=3, experience_max=6, skills=["Swift", "SwiftUI", "Combine", "MapKit"],
                description="Build the app 9,000 drivers open every morning: routes, deliveries and earnings, "
                            "fast and reliable on a patchy network.",
                deadline=self.now + timedelta(days=18))),
            (3, "Data Analyst", dict(
                department="Operations", location="Pune", work_mode="onsite", salary_min=900000,
                salary_max=1300000, experience_min=1, experience_max=3, skills=["SQL", "Python", "Dashboards"],
                description="Turn fleet and battery data into the numbers our city teams run on every day.",
                deadline=self.now + timedelta(days=11))),
            (1.5, "Product Manager, Fleet", dict(
                department="Product", location="Bengaluru", work_mode="hybrid", salary_min=2600000,
                salary_max=3600000, experience_min=4, experience_max=8,
                skills=["Product discovery", "B2B SaaS", "Analytics", "Roadmapping"],
                description="Own the tools fleet managers use to plan, dispatch and charge hundreds of vehicles.",
                deadline=self.now + timedelta(days=25))),
        ]
        for days, title, fields in openings:
            with moment(self.ago(days=days)):
                job = Job.objects.create(company=kestrel, created_by=neel, title=title,
                                         status=JobStatus.PUBLISHED, published_at=timezone.now(), **fields)
                if title.startswith("Product"):
                    Round.objects.create(job=job, order=1, title="Product sense", round_type="interview",
                                         duration_minutes=45, cutoff_value=60, rubric=INTERVIEW_RUBRIC,
                                         interviewer_guide=INTERVIEW_GUIDE)
                    Round.objects.create(job=job, order=2, title="Hiring manager interview", round_type="interview",
                                         duration_minutes=30, cutoff_value=60, rubric=INTERVIEW_RUBRIC,
                                         interviewer_guide=INTERVIEW_GUIDE)
                else:
                    self.rounds(job, light=True)

    def backend_job(self):
        """A test is running right now: two candidates have finished it, two haven't started."""
        with moment(self.ago(days=12)):
            job = self.job("Backend Engineer", department="Platform", location="Chennai", work_mode="hybrid",
                           salary_min=1400000, salary_max=2200000, experience_min=1, experience_max=4,
                           skills=["Python", "Django", "PostgreSQL", "REST", "Redis"],
                           description="Design and build the APIs behind Lumen's developer platform.\n\n"
                                       "You'll own services end to end — from data model to production metrics — "
                                       "and work closely with product and design.",
                           responsibilities="Build reliable, well-tested Django services\nDesign schemas and APIs\n"
                                            "Review code and mentor teammates\nImprove performance and observability",
                           deadline=self.now + timedelta(days=21))
            self.form(job, [("Notice period", "select", ["Immediate", "15 days", "30 days", "60+ days"]),
                            ("Current CTC (₹)", "number", []),
                            ("Most interesting thing you've built", "textarea", [])])
            aptitude = self.rounds(job)
        for key, days in (("riya", 5), ("vikram", 4), ("sara", 3.2), ("dev", 2.1)):
            notice, ctc, built = BACKEND_ANSWERS[key]
            with moment(self.ago(days=days)):
                submit_application(job, self.people[key], {
                    "notice-period": notice, "current-ctc": ctc, "most-interesting-thing-youve-built": built}, {})
        aptitude.opens_at, aptitude.closes_at = self.ago(hours=1), self.now + timedelta(days=3)
        aptitude.save()
        with moment(self.ago(minutes=62)):
            pipeline.start_round(aptitude, self.maya)
        self.take(aptitude, "vikram", correct=17, at=self.ago(minutes=50), minutes=19)
        self.take(aptitude, "sara", correct=12, at=self.ago(minutes=31), minutes=24)

    def graduate_job(self):
        """Applicants are waiting for the first round to start."""
        with moment(self.ago(days=6)):
            job = self.job("Graduate Software Engineer", department="Engineering", location="Chennai",
                           work_mode="onsite", salary_min=800000, salary_max=1000000,
                           skills=["Data structures", "Any one language", "SQL"],
                           description="Join our 2027 graduate programme: six months of rotations across "
                                       "platform, product and infrastructure teams, then a permanent team.",
                           deadline=self.now + timedelta(days=14))
            self.rounds(job, light=True)
        for key, hours in (("meera", 130), ("karthik", 75), ("ananya", 50), ("rahul", 26), ("nisha", 5)):
            with moment(self.ago(hours=hours)):
                submit_application(job, self.people[key], {}, {})

    def intern_job(self):
        """The test is done and graded; interviews are booked for tomorrow and one is still to schedule."""
        with moment(self.ago(days=20)):
            job = self.job("Frontend Engineering Intern", department="Design Engineering", location="Remote",
                           work_mode="remote", employment_type="internship", salary_min=40000, salary_max=50000,
                           salary_period="monthly", skills=["React", "TypeScript", "CSS"],
                           description="A six-month internship building the next version of our web app with React.",
                           deadline=self.ago(days=8))
            test = self.rounds(job, light=True)
        for key, days in (("isha", 12), ("aditya", 11.4), ("ananya", 10.6), ("kavya", 10), ("rohan", 9.3)):
            with moment(self.ago(days=days)):
                submit_application(job, self.people[key], {}, {})
        test.opens_at, test.closes_at = self.ago(days=7), self.ago(days=5)
        test.save()
        with moment(self.ago(days=7, hours=2)):
            pipeline.start_round(test, self.maya)
        for key, correct, hours in (("isha", 19, 165), ("aditya", 15, 158), ("ananya", 14, 149), ("kavya", 13, 141),
                                    ("rohan", 9, 128)):
            self.take(test, key, correct, at=self.ago(hours=hours), minutes=26)
        with moment(self.ago(days=4, hours=20)):
            pipeline.finalize_round(test, self.maya)
        interview = job.rounds.get(order=2)
        with moment(self.ago(days=4, hours=19)):
            pipeline.start_round(interview, self.maya)
        with moment(self.ago(days=3)):
            self.session(interview, "isha", self.arjun, self.local(1, 10))
            self.session(interview, "ananya", self.arjun, self.local(1, 11))
            self.session(interview, "aditya", self.maya, self.local(2, 15))

    def draft_job(self):
        self.job("Site Reliability Engineer", location="Bengaluru", work_mode="hybrid",
                 skills=["Kubernetes", "Terraform", "Go"], description="Keep Lumen fast and up.",
                 deadline=self.now + timedelta(days=40), status=JobStatus.DRAFT, published_at=None)

    def designer_job(self):
        """Interviews are scored; one candidate has an offer, two wait for a decision."""
        with moment(self.ago(days=30)):
            job = self.job("Product Designer", department="Design", location="Chennai", work_mode="hybrid",
                           salary_min=1600000, salary_max=2400000, experience_min=2, experience_max=6,
                           skills=["Figma", "Design systems", "Prototyping", "User research"],
                           description="Shape how two million engineers use Lumen, from their first run to their "
                                       "hundredth deploy.\n\nYou'll own features end to end with an engineer and a "
                                       "product manager: research, flows, prototypes and the details that make them "
                                       "feel finished.",
                           responsibilities="Design flows, prototypes and production-ready UI\n"
                                            "Grow and look after our design system\n"
                                            "Run lightweight research with real users\n"
                                            "Work closely with engineering through launch",
                           deadline=self.ago(days=15))
            review = Round.objects.create(
                job=job, order=1, title="Portfolio review", round_type="interview", duration_minutes=45,
                cutoff_value=60, rubric=DESIGN_RUBRIC,
                instructions="Bring two projects you're proud of. We'll ask about your process, the trade-offs "
                             "you made and what you learned.",
                interviewer_guide="Ask them to pick two projects. For each, ask what they'd change now and how "
                                  "they knew the design worked.\nLook for clear reasoning more than polish.\n"
                                  "Leave ten minutes for their questions.")
        for key, days in (("priya", 24), ("neha", 22), ("arnav", 21), ("tanvi", 19)):
            with moment(self.ago(days=days)):
                submit_application(job, self.people[key], {}, {})
        with moment(self.ago(days=14)):
            pipeline.start_round(review, self.maya)
        self.interviews(review, scheduled=self.ago(days=13), plan=[
            ("priya", self.arjun, self.local(-10, 11), (9, 9, 8), "strong_yes",
             "Superb systems thinking. Her design-system work maps straight onto what we need."),
            ("neha", self.maya, self.local(-9, 14), (8, 7, 8), "yes",
             "Strong interaction design. Less depth in research, but she learns fast."),
            ("arnav", self.arjun, self.local(-9, 16), (7, 8, 6), "yes",
             "Good product instincts. The portfolio could show more of the process."),
            ("tanvi", self.maya, self.local(-8, 10, 30), (5, 4, 6), "no",
             "Lovely visual work, but not enough product and interaction experience for this role."),
        ])
        with moment(self.ago(days=6)):
            pipeline.finalize_round(review, self.maya)
        priya = self.people["priya"].applications.get(job=job)
        with moment(self.ago(days=3)):
            decide(priya, ApplicationStatus.SELECTED, self.maya, "Exceptional craft and product sense.")
        with moment(self.ago(days=2)):
            self.send_offer(priya, ctc=2100000, joins_in=32, respond_in=5)

    def advocate_job(self):
        """A finished hire from earlier in the year: one offer accepted, the job closed."""
        with moment(self.ago(days=75)):
            job = self.job("Developer Advocate", department="Developer Relations", location="Remote",
                           work_mode="remote", salary_min=1800000, salary_max=2600000, experience_min=3,
                           experience_max=7, skills=["Public speaking", "Technical writing", "Python", "APIs"],
                           description="Help developers succeed with Lumen through talks, docs, samples and "
                                       "community.",
                           deadline=self.ago(days=45))
            talk = Round.objects.create(
                job=job, order=1, title="Talk and Q&A", round_type="interview", duration_minutes=60,
                cutoff_value=60, rubric=TALK_RUBRIC,
                instructions="Give a 20-minute talk on a developer tool you love, then take questions.",
                interviewer_guide="Ask one beginner question and one expert question.\n"
                                  "Notice how they handle a question they can't answer.")
        for key, days in (("farah", 70), ("kabir", 68), ("leo", 66)):
            with moment(self.ago(days=days)):
                submit_application(job, self.people[key], {}, {})
        with moment(self.ago(days=44)):
            pipeline.start_round(talk, self.maya)
        self.interviews(talk, scheduled=self.ago(days=43), plan=[
            ("farah", self.maya, self.local(-42, 11), (9, 8, 9), "strong_yes",
             "Engaging talk. She handled the hard questions with ease."),
            ("kabir", self.arjun, self.local(-42, 15), (7, 7, 6), "yes",
             "A solid talk, a little light on technical depth."),
            ("leo", self.maya, self.local(-41, 12), (5, 5, 6), "no",
             "A promising speaker who needs more depth on APIs."),
        ])
        with moment(self.ago(days=39)):
            pipeline.finalize_round(talk, self.maya)
        farah = self.people["farah"].applications.get(job=job)
        kabir = self.people["kabir"].applications.get(job=job)
        with moment(self.ago(days=37)):
            decide(farah, ApplicationStatus.SELECTED, self.maya, "Our clear first choice.")
            decide(kabir, ApplicationStatus.REJECTED, self.maya, "We chose someone with deeper API experience.")
        with moment(self.ago(days=36)):
            offer = self.send_offer(farah, ctc=2400000, joins_in=-10, respond_in=-29)
        with moment(self.ago(days=34)):
            self.accept_offer(offer)
        with moment(self.ago(days=33)):
            job.status = JobStatus.CLOSED
            job.save(update_fields=["status", "updated_at"])

    # ---------- Building blocks ----------

    def ago(self, **delta):
        return self.now - timedelta(**delta)

    def local(self, days_ahead, hour, minute=0):
        """A wall-clock time in the company's timezone, `days_ahead` from today (negative for the past)."""
        day = timezone.localdate(self.now) + timedelta(days=days_ahead)
        return timezone.make_aware(datetime.combine(day, time(hour, minute)))

    def user(self, email, first, last, role, **extra):
        return User.objects.create_user(email=email, password=PASSWORD, first_name=first, last_name=last, role=role,
                                        is_email_verified=True, date_joined=timezone.now(), **extra)

    def candidate(self, index, key, first, last, headline, city, years, skills, school, degree, graduated, job):
        user = self.user(f"{key}@example.com", first, last, Role.CANDIDATE,
                         phone=f"+91 98{index:03d} {40000 + index * 1237:05d}")
        handle = f"{first}{last}".lower()
        details = {
            "experience": [{"company": job[0], "title": job[1], "start": str(self.now.year - max(1, round(years))),
                            "end": "Present", "summary": ""}] if job else [],
            "education": [{"school": school, "degree": degree, "start": str(graduated - 4), "end": str(graduated),
                           "score": ""}],
            **PROFILES.get(key, {}),
        }
        profile = CandidateProfile.objects.create(
            user=user, headline=headline, location=city, experience_years=years, skills=skills,
            **{"links": [f"https://github.com/{handle}", f"https://linkedin.com/in/{handle}"], **details})
        profile.resume.save("resume.pdf", resume_pdf(f"{first} {last}", headline))
        return user

    def job(self, title, **fields):
        fields.setdefault("status", JobStatus.PUBLISHED)
        fields.setdefault("published_at", timezone.now())
        return Job.objects.create(company=self.lumen, created_by=self.maya, title=title, **fields)

    def form(self, job, fields):
        from django.utils.text import slugify

        for i, (label, kind, options) in enumerate(fields):
            ApplicationField.objects.create(job=job, key=slugify(label)[:50], label=label, field_type=kind,
                                            options=options, required=kind != "textarea", order=i)

    def rounds(self, job, light=False):
        aptitude = Round.objects.create(
            job=job, order=1, title="Aptitude test", round_type="test", duration_minutes=30, cutoff_value=60,
            instructions="Twenty questions on quantitative and logical reasoning, two marks each. "
                         "There's no negative marking, so answer every question.",
        )
        for i, (body, options, answer) in enumerate(APTITUDE):
            Question.objects.create(round=aptitude, kind=QuestionKind.MCQ_SINGLE, body=body, marks=2, order=i,
                                    options=[{"id": chr(97 + k), "text": t} for k, t in enumerate(options)],
                                    correct_options=[chr(97 + answer)])
        if light:
            Round.objects.create(job=job, order=2, title="Technical interview", round_type="interview",
                                 duration_minutes=45, cutoff_value=60, rubric=INTERVIEW_RUBRIC,
                                 interviewer_guide=INTERVIEW_GUIDE)
            return aptitude
        quiz = Round.objects.create(job=job, order=2, title="Backend fundamentals", round_type="test",
                                    duration_minutes=15, cutoff_type="top_n", cutoff_value=10,
                                    instructions="Some questions have more than one correct answer.")
        for i, (body, options, answers) in enumerate(TECH_MCQ):
            Question.objects.create(
                round=quiz, kind=QuestionKind.MCQ_MULTI if len(answers) > 1 else QuestionKind.MCQ_SINGLE, body=body,
                marks=2, negative_marks=0.5, order=i, options=[{"id": chr(97 + k), "text": t} for k, t in enumerate(options)],
                correct_options=[chr(97 + a) for a in answers],
            )
        coding = Round.objects.create(job=job, order=3, title="Coding challenge", round_type="test", duration_minutes=60,
                                      cutoff_value=50, instructions="Two coding problems and one SQL problem. Hidden test cases decide your score.")
        for i, problem in enumerate(CODING):
            q = Question.objects.create(round=coding, kind=QuestionKind.CODING, title=problem["title"], body=problem["body"],
                                        marks=10, order=i, languages=["python", "javascript"],
                                        starter_code=problem["starter"])
            for inp, out, sample in problem["cases"]:
                TestCase.objects.create(question=q, input=inp, expected_output=out, is_sample=sample)
        sql = Question.objects.create(
            round=coding, kind=QuestionKind.DATABASE, title=SQL_PROBLEM["title"], body=SQL_PROBLEM["body"], marks=10,
            order=len(CODING), languages=["mysql", "postgresql", "mssql", "oracle", "sqlite", "pandas"],
            schema=SQL_PROBLEM["schema"])
        for departments, employees, rows, sample in SQL_PROBLEM["cases"]:
            TestCase.objects.create(
                question=sql, is_sample=sample,
                input=json.dumps({"tables": {"departments": departments, "employees": employees}}),
                expected_output=json.dumps({"columns": ["department", "employee", "salary"], "rows": rows}))
        Round.objects.create(job=job, order=4, title="Pair programming", round_type="live_practical",
                             duration_minutes=45, cutoff_value=60,
                             instructions="Share your screen and build a small feature while we pair with you.",
                             rubric=[{"name": "Problem solving", "max": 10}, {"name": "Code quality", "max": 10},
                                     {"name": "Communication", "max": 10}],
                             interviewer_guide="Reveal the task once the candidate is sharing their screen. "
                                               "Let them drive; nudge only if they're stuck for more than five minutes.")
        Round.objects.create(job=job, order=5, title="Hiring manager interview", round_type="interview",
                             duration_minutes=30, cutoff_value=60, schedule_mode=ScheduleMode.FIXED,
                             rubric=[{"name": "Culture add", "max": 10}, {"name": "Depth", "max": 10},
                                     {"name": "Communication", "max": 10}],
                             interviewer_guide=INTERVIEW_GUIDE)
        return aptitude

    def take(self, rnd, key, correct, at, minutes):
        """Sit a test: start at `at`, get the first `correct` questions right and submit `minutes` later."""
        application = self.people[key].applications.get(job=rnd.job)
        with moment(at):
            attempt = pipeline.start_attempt(rnd, application, consent=True)
        with moment(at + timedelta(minutes=minutes)):
            for i, question in enumerate(rnd.questions.order_by("order")):
                choice = question.correct_options if i < correct else ["d"]
                pipeline.save_answer(attempt, question.id, selected_options=choice)
            pipeline.submit_attempt(attempt)

    def session(self, rnd, key, interviewer, when):
        application = self.people[key].applications.get(job=rnd.job)
        session = LiveSession.objects.create(application=application, round=rnd, interviewer=interviewer,
                                             scheduled_at=when, duration_minutes=rnd.duration_minutes)
        RoundProgress.objects.filter(application=application, round=rnd).update(status=ProgressStatus.SCHEDULED)
        announce_session(session)
        return session

    def interviews(self, rnd, scheduled, plan):
        """Book every session on `scheduled`, then file each scorecard just after its session ends."""
        with moment(scheduled):
            booked = [(self.session(rnd, key, interviewer, when), marks, verdict, feedback)
                      for key, interviewer, when, marks, verdict, feedback in plan]
        for session, marks, verdict, feedback in booked:
            with moment(session.scheduled_at + timedelta(minutes=session.duration_minutes + 5)):
                self.scorecard(session, marks, verdict, feedback)

    def scorecard(self, session, marks, verdict, feedback):
        rubric = session.round.rubric
        total = sum(Decimal(str(m)) for m in marks)
        maximum = sum(Decimal(str(c["max"])) for c in rubric)
        session.scores = [{"name": c["name"], "score": float(m), "max": float(c["max"])} for c, m in zip(rubric, marks)]
        session.total_score, session.max_score = total, maximum
        session.recommendation, session.feedback = verdict, feedback
        session.status = SessionStatus.COMPLETED
        session.save()
        progress = RoundProgress.objects.get(application=session.application, round=session.round)
        progress.set_score(total, maximum)
        progress.status = ProgressStatus.COMPLETED
        progress.save()

    def send_offer(self, application, ctc, joins_in, respond_in):
        today = timezone.localdate(self.now)
        offer = Offer.objects.create(
            application=application, template=self.template, ctc=ctc, location=application.job.location,
            joining_date=today + timedelta(days=joins_in), respond_by=today + timedelta(days=respond_in),
            signatory_name=self.maya.full_name, signatory_title=self.maya.title)
        offer.body = render_body(self.template.body, offer)
        build_pdf(offer)
        offer.status, offer.sent_at = OfferStatus.SENT, timezone.now()
        offer.save()
        change_status(application, ApplicationStatus.OFFERED, self.maya, "Offer letter sent")
        job = application.job
        notify(application.candidate, "offer", f"Your offer from {job.company.name} 🎉",
               f"Congratulations! {job.company.name} has offered you the role of {job.title}. "
               f"Review and respond by {offer.respond_by:%d %B %Y}.", f"/offers/{offer.id}", action="View offer")
        return offer

    def accept_offer(self, offer):
        offer.status, offer.responded_at = OfferStatus.ACCEPTED, timezone.now()
        offer.save()
        application = offer.application
        change_status(application, ApplicationStatus.HIRED, application.candidate)
        notify_many([self.maya, self.arjun], "offer_accepted", f"{application.candidate.full_name} accepted your offer",
                    application.job.title, f"/hr/applications/{application.id}")

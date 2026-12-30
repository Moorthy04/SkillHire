"""Fill a development database with a realistic, clickable demo.

    python manage.py seed_demo            # adds demo data (safe to run again)
    python manage.py seed_demo --reset    # wipes the database first
"""

import io
from datetime import timedelta

from django.core.files.base import ContentFile
from django.core.management import call_command
from django.core.management.base import BaseCommand
from django.db import transaction
from django.test.utils import override_settings
from django.utils import timezone
from reportlab.lib.pagesizes import A4
from reportlab.pdfgen import canvas

from apps.accounts.models import CandidateProfile, Role, User
from apps.applications.services import submit_application
from apps.assessments import services as pipeline
from apps.assessments.models import Question, QuestionKind, Round, ScheduleMode, TestCase
from apps.jobs.models import ApplicationField, Job, JobStatus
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


class Command(BaseCommand):
    help = "Create demo companies, jobs, candidates and a running assessment."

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
            ("karthik@example.com", "Fresh graduate candidate"),
        ]:
            self.stdout.write(f"  {email:<28} {what}")

    def user(self, email, first, last, role, **extra):
        return User.objects.create_user(email=email, password=PASSWORD, first_name=first, last_name=last, role=role,
                                        is_email_verified=True, **extra)

    def build(self):
        now = timezone.now()
        admin = User.objects.create_superuser("admin@skillhire.dev", PASSWORD, first_name="Asha", last_name="Admin")

        lumen = Company.objects.create(
            name="Lumen Labs", domain="lumenlabs.io", website="https://lumenlabs.io", industry="Software",
            size="201-500", registration_number="U72900TN2019PTC123456", city="Chennai", state="Tamil Nadu",
            about="Lumen Labs builds developer tools used by 2 million engineers. We care about craft, kindness "
                  "and shipping things that last.",
        )
        lumen.set_verification(VerificationStatus.VERIFIED, admin)
        maya = self.user("maya@lumenlabs.io", "Maya", "Iyer", Role.HR, phone="+91 98400 11111")
        arjun = self.user("arjun@lumenlabs.io", "Arjun", "Mehta", Role.HR)
        CompanyMember.objects.create(company=lumen, user=maya, role=CompanyRole.OWNER)
        CompanyMember.objects.create(company=lumen, user=arjun, role=CompanyRole.INTERVIEWER)

        orbit = Company.objects.create(name="Orbit Systems", domain="orbitsystems.com", website="https://orbitsystems.com",
                                       industry="Fintech", size="51-200", registration_number="U65999KA2021PTC654321",
                                       city="Bengaluru", state="Karnataka")
        lena = self.user("lena@orbitsystems.com", "Lena", "Dsouza", Role.HR)
        CompanyMember.objects.create(company=orbit, user=lena, role=CompanyRole.OWNER)

        backend = self.job(lumen, maya, "Backend Engineer", department="Platform", location="Chennai",
                           work_mode="hybrid", salary_min=1400000, salary_max=2200000, experience_min=1,
                           experience_max=4, skills=["Python", "Django", "PostgreSQL", "REST", "Redis"],
                           description="Design and build the APIs behind Lumen's developer platform.\n\n"
                                       "You'll own services end to end — from data model to production metrics — "
                                       "and work closely with product and design.",
                           responsibilities="Build reliable, well-tested Django services\nDesign schemas and APIs\n"
                                            "Review code and mentor teammates\nImprove performance and observability",
                           deadline=now + timedelta(days=21))
        self.form(backend, [("Notice period", "select", ["Immediate", "15 days", "30 days", "60+ days"]),
                            ("Current CTC (₹)", "number", []),
                            ("Most interesting thing you've built", "textarea", [])])
        aptitude = self.rounds(backend)

        graduate = self.job(lumen, maya, "Graduate Software Engineer", department="Engineering", location="Chennai",
                            work_mode="onsite", salary_min=800000, salary_max=1000000,
                            skills=["Data structures", "Any one language", "SQL"],
                            description="Join our 2027 graduate programme: six months of rotations across "
                                        "platform, product and infrastructure teams, then a permanent team.",
                            deadline=now + timedelta(days=14))
        self.rounds(graduate, light=True)

        intern = self.job(lumen, maya, "Frontend Engineering Intern", department="Design Engineering",
                          location="Remote", work_mode="remote", employment_type="internship", salary_min=40000,
                          salary_max=50000, salary_period="monthly", skills=["React", "TypeScript", "CSS"],
                          description="A six-month internship building the next version of our web app with React.",
                          deadline=now + timedelta(days=30))
        self.rounds(intern, light=True)
        draft = self.job(lumen, maya, "Site Reliability Engineer", location="Bengaluru", work_mode="hybrid",
                         skills=["Kubernetes", "Terraform", "Go"], description="Keep Lumen fast and up.",
                         deadline=now + timedelta(days=40))
        draft.status = JobStatus.DRAFT
        draft.published_at = None
        draft.save()

        people = [
            ("riya@example.com", "Riya", "Sharma", "Backend developer · Python, Django", "Chennai", 2.5,
             ["Python", "Django", "PostgreSQL", "Docker"]),
            ("vikram@example.com", "Vikram", "Nair", "Software engineer at a fintech startup", "Kochi", 3,
             ["Python", "FastAPI", "AWS"]),
            ("sara@example.com", "Sara", "Khan", "Full-stack engineer", "Hyderabad", 1.5, ["Django", "React"]),
            ("dev@example.com", "Dev", "Patel", "Backend engineer · Go and Python", "Ahmedabad", 4,
             ["Go", "Python", "Redis"]),
        ]
        candidates = []
        for email, first, last, headline, city, years, skills in people:
            user = self.user(email, first, last, Role.CANDIDATE, phone="+91 90000 00000")
            profile = CandidateProfile.objects.create(
                user=user, headline=headline, location=city, experience_years=years, skills=skills,
                github_url=f"https://github.com/{first.lower()}", linkedin_url=f"https://linkedin.com/in/{first.lower()}",
                education=[{"school": "Anna University", "degree": "B.E. Computer Science", "start": "2016", "end": "2020"}],
                experience=[{"company": "Acme Corp", "title": "Software Engineer", "start": "2021", "end": "Present"}],
            )
            profile.resume.save("resume.pdf", resume_pdf(f"{first} {last}", headline))
            candidates.append(user)

        for user in candidates:
            submit_application(backend, user, {"notice-period": "30 days", "current-ctc": 1200000,
                                               "most-interesting-thing-youve-built": "A billing engine."}, {})
        # Round 1 is running: candidates can take it now.
        aptitude.opens_at, aptitude.closes_at = now - timedelta(hours=1), now + timedelta(days=3)
        aptitude.save()
        pipeline.start_round(aptitude, maya)
        self.take(aptitude, candidates[1], correct=17)
        self.take(aptitude, candidates[2], correct=12)

        for email, first, last, headline in [("karthik@example.com", "Karthik", "S", "Computer science graduate, 2026"),
                                             ("ananya@example.com", "Ananya", "R", "Junior Java developer")]:
            user = self.user(email, first, last, Role.CANDIDATE)
            profile = CandidateProfile.objects.create(user=user, headline=headline, location="Coimbatore",
                                                      skills=["Java", "SQL", "Data structures"])
            profile.resume.save("resume.pdf", resume_pdf(f"{first} {last}", headline))

    def job(self, company, hr, title, **fields):
        job = Job.objects.create(company=company, created_by=hr, title=title, status=JobStatus.PUBLISHED,
                                 published_at=timezone.now(), **fields)
        return job

    def form(self, job, fields):
        from django.utils.text import slugify

        for i, (label, kind, options) in enumerate(fields):
            ApplicationField.objects.create(job=job, key=slugify(label)[:50], label=label, field_type=kind,
                                            options=options, required=kind != "textarea", order=i)

    def rounds(self, job, light=False):
        aptitude = Round.objects.create(
            job=job, order=1, title="Aptitude test", round_type="aptitude", duration_minutes=30, cutoff_value=60,
            instructions="Twenty questions on quantitative and logical reasoning, two marks each. "
                         "There's no negative marking, so answer every question.",
        )
        for i, (body, options, answer) in enumerate(APTITUDE):
            Question.objects.create(round=aptitude, kind=QuestionKind.MCQ_SINGLE, body=body, marks=2, order=i,
                                    options=[{"id": chr(97 + k), "text": t} for k, t in enumerate(options)],
                                    correct_options=[chr(97 + answer)])
        if light:
            Round.objects.create(job=job, order=2, title="Technical interview", round_type="interview",
                                 duration_minutes=45, cutoff_value=60)
            return aptitude
        mcq = Round.objects.create(job=job, order=2, title="Technical MCQ", round_type="mcq", duration_minutes=15,
                                   cutoff_type="top_n", cutoff_value=10,
                                   instructions="Some questions have more than one correct answer.")
        for i, (body, options, answers) in enumerate(TECH_MCQ):
            Question.objects.create(
                round=mcq, kind=QuestionKind.MCQ_MULTI if len(answers) > 1 else QuestionKind.MCQ_SINGLE, body=body,
                marks=2, negative_marks=0.5, order=i, options=[{"id": chr(97 + k), "text": t} for k, t in enumerate(options)],
                correct_options=[chr(97 + a) for a in answers],
            )
        coding = Round.objects.create(job=job, order=3, title="Coding round", round_type="coding", duration_minutes=60,
                                      cutoff_value=50, instructions="Two problems. Hidden test cases decide your score.")
        for i, problem in enumerate(CODING):
            q = Question.objects.create(round=coding, kind=QuestionKind.CODING, title=problem["title"], body=problem["body"],
                                        marks=10, order=i, languages=["python", "javascript"],
                                        starter_code=problem["starter"])
            for inp, out, sample in problem["cases"]:
                TestCase.objects.create(question=q, input=inp, expected_output=out, is_sample=sample)
        Round.objects.create(job=job, order=4, title="Live practical", round_type="live_practical",
                             duration_minutes=45, cutoff_value=60,
                             instructions="Share your screen and build a small feature while we pair with you.")
        Round.objects.create(job=job, order=5, title="One-on-one interview", round_type="interview",
                             duration_minutes=30, cutoff_value=60, schedule_mode=ScheduleMode.FIXED,
                             rubric=[{"name": "Culture add", "max": 10}, {"name": "Depth", "max": 10},
                                     {"name": "Communication", "max": 10}])
        return aptitude

    def take(self, rnd, user, correct):
        application = user.applications.get(job=rnd.job)
        attempt = pipeline.start_attempt(rnd, application, consent=True)
        for i, question in enumerate(rnd.questions.order_by("order")):
            choice = question.correct_options if i < correct else ["d"]
            pipeline.save_answer(attempt, question.id, selected_options=choice)
        pipeline.submit_attempt(attempt)

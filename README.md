# SkillHire

Hiring, end to end. A company posts a job, sets its own rounds and cutoffs, and runs every round on the platform — proctored aptitude and MCQ tests, coding with hidden test cases, a live practical over screen share, a one-on-one interview — then selects candidates and sends a PDF offer letter.

```
skillhire/
├── backend/        Django + Django REST Framework API
├── frontend/       React (JavaScript) + Vite + Tailwind CSS
├── .venv/          Python virtual environment (not committed)
├── .env            Local settings and secrets (not committed; copy .env.example)
└── docker-compose.yml   Optional PostgreSQL and Redis
```

## Run it locally

You need Python 3.12+ and Node 20+.

```bash
# 1. Backend
python3 -m venv .venv                      # or: uv venv .venv
.venv/bin/pip install -r backend/requirements.txt
cp .env.example .env                       # then set SECRET_KEY
cd backend
../.venv/bin/python manage.py migrate
../.venv/bin/python manage.py seed_demo    # demo companies, jobs, candidates and a live test
../.venv/bin/python manage.py runserver    # http://127.0.0.1:8000

# 2. Frontend (new terminal)
cd frontend
npm install
npm run dev                                # http://localhost:5173
```

The Vite dev server proxies `/api` and `/media` to Django, so open **http://localhost:5173**.

In development, emails (verification links, invites, notifications) are printed in the Django terminal. Copy the link from there.

### Demo accounts

Every account's password is `SkillHire@2026`.

| Email | Role | What to try |
|---|---|---|
| admin@skillhire.dev | Super Admin | Verify **Orbit Systems** in the company review queue |
| maya@lumenlabs.io | HR owner, Lumen Labs | Backend Engineer → pipeline: round 1 is running, see results, set the cutoff, finalise |
| arjun@lumenlabs.io | Interviewer, Lumen Labs | Live sessions and scorecards |
| lena@orbitsystems.com | HR, unverified company | Drafts allowed, publishing blocked until verified |
| riya@example.com | Candidate | Applications → Backend Engineer → take the open aptitude test |
| karthik@example.com | Candidate | Apply to the Graduate Software Engineer job |

Reset the demo at any time with `python manage.py seed_demo --reset`.

### Tests

```bash
cd backend && ../.venv/bin/python manage.py test tests
cd frontend && npm run lint
```

The backend tests run the whole hiring flow through the API: company signup, verification, a job with aptitude, coding and interview rounds, applications, real code execution, cutoffs with an HR override, scorecards, selection, the PDF offer and acceptance.

## How it works

**Roles.** Job applicant (candidate), Company HR (owner, recruiter, interviewer), Super Admin.

**Company onboarding.** HR signs up with their company email (personal domains are refused), confirms it and can start drafting at once. A job can only be **published** after the Super Admin verifies the company. The first HR invites teammates.

**The pipeline.** Each job has ordered rounds. HR starts a round and every eligible candidate is invited:

- *Aptitude / technical MCQ*: single- or multi-answer questions, optional negative marking, shuffled order, graded instantly.
- *Coding*: problems with sample and hidden test cases in Python, JavaScript, C, C++ or Java. Scores are partial, based on the share of test cases passed.
- *Live practical*: a video call where the candidate shares their screen and codes live. The task is revealed when the interviewer chooses, and the interviewer fills in a rubric scorecard.
- *Interview*: the same live-session tooling, with its own rubric.

When a round ends, HR previews the cutoff (minimum score %, top N, or top percentile; ties at the boundary all pass), can override individual candidates, and finalises. Candidates who qualify move on, the others are told they didn't qualify, and no one sees scores. After the last round, HR marks each candidate Selected, Rejected or On hold, then generates an offer from a template. The candidate receives a PDF and accepts or declines before the deadline. Every status change is logged.

**Proctoring.** The platform enforces full screen, detects tab and window switches, blocks copy and paste, takes webcam snapshots and runs on-device face detection (no face / several faces). It can also listen for background noise. Each of these is logged as a flag for HR to review. A browser can detect these things but cannot block other apps, so flags are for human review and never fail anyone automatically.

**Rules that apply everywhere.** A rejected candidate can apply to the same company again after 180 days. Notifications are sent in-app and by email.

## Configuration (.env)

| Setting | Default | Notes |
|---|---|---|
| `DATABASE_URL` | SQLite file | e.g. `postgres://user:pass@localhost:5432/skillhire` |
| `CELERY_TASK_ALWAYS_EAGER` | `True` | Set `False` and run `celery -A config worker` to send emails in the background via Redis |
| `CODE_RUNNER` | `local` | **`local` runs candidate code directly on the server and is only for development.** Use `judge0` in production |
| `JUDGE0_URL`, `JUDGE0_API_KEY` | — | A self-hosted Judge0 CE instance (sandboxed code execution) |
| `JITSI_DOMAIN` | `meet.jit.si` | The public server makes the first participant sign in. Self-host Jitsi or use JaaS in production |
| `EMAIL_*` | console | Any SMTP provider |

## Going to production

- PostgreSQL, Redis and a Celery worker; `DEBUG=False`; a strong `SECRET_KEY`; HTTPS.
- Judge0 for code execution (never `CODE_RUNNER=local`).
- A self-hosted Jitsi or JaaS account for live rounds.
- Object storage (S3 or similar) for résumés, snapshots and offer letters.
- `python manage.py collectstatic`, then serve `frontend/dist` from a CDN or web server.

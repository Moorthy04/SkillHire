# SkillHire

**Hiring, end to end, on one platform.**

A company posts a job, builds its own application form and defines the rounds and cutoffs. Every round then runs inside SkillHire:

- proctored aptitude and MCQ tests;
- coding problems with hidden test cases;
- a live practical over screen share;
- a one-on-one interview.

HR then picks the final candidates and sends a PDF offer letter. Candidates search, apply, take every round and accept the offer in the same place.

![SkillHire landing page](docs/screenshots/landing.png)

## Who it's for

SkillHire has three sides.

**Job applicants**
- Build a profile with a résumé, skills, education and experience.
- Search and save jobs, and apply through each job's own form.
- Take rounds in a proctored test room with a built-in code editor, and join live rounds by video.
- Track every application's status, and accept or decline offers.

**Company HR**
- Register the company with a work email and invite teammates as owner, recruiter or interviewer.
- Post jobs with eligibility, skills, salary, deadline and a custom application form.
- Design the pipeline: ordered rounds, a question bank per round and a cutoff rule.
- Review attempts and proctoring flags, schedule live sessions and fill scorecards.
- Finalise each round, make the final decision and send offers from a template.

**Super Admin**
- Verify companies before they can publish jobs.
- Manage users, take down jobs, and see platform-wide statistics.

## Features

### Rounds

| Round | How it works |
|---|---|
| **Aptitude / Technical MCQ** | Single- or multi-answer questions with optional negative marking and shuffled order. Graded the moment the test is submitted. |
| **Coding** | Problems with sample and hidden test cases in Python, JavaScript, C, C++ and Java. Partial credit by the weight of the test cases passed. |
| **Live practical** | A video call where the candidate shares their screen and codes live. The interviewer chooses when to reveal the task, then scores it against a rubric. |
| **Interview** | The same live-session tooling with its own rubric scorecard. |

![HR dashboard](docs/screenshots/hr-dashboard.png)

### Cutoffs and decisions

When a round closes, HR previews who passes before finalising. The cutoff can be:

- a minimum score;
- the top N candidates;
- the top percentile.

Candidates tied at the boundary all pass, and HR can override any individual result. Candidates are only told whether they qualified, never their scores.

After the last round, HR marks each candidate **Selected**, **Rejected** or **On hold** and generates an offer letter. The offer is a PDF built from a template with placeholders, and it expires at its deadline. Every status change is recorded.

### Proctoring

![Proctored test with webcam preview](docs/screenshots/proctored-test.png)

During a test the platform:

- requires full screen, and detects tab and window switches;
- blocks copy and paste;
- takes a webcam snapshot every minute;
- runs face detection in the browser (MediaPipe) to spot no face or more than one face;
- can listen for sustained background noise.

Each event is logged as a flag that HR can review. A web page can detect these things but can't stop other apps from running, so flags are evidence for a human to judge. No candidate is ever failed automatically because of a flag.

### Platform rules

- HR sign-up needs a company email; free email domains are refused.
- A company can draft jobs right away, but it can only publish after the Super Admin verifies it.
- A rejected candidate can apply to the same company again after 180 days.
- Notifications are sent in the app and by email.

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | React 19 (JavaScript), Vite, Tailwind CSS v4, TanStack Query, React Router, React Hook Form + Zod, Motion, Sonner, Lucide icons, Monaco editor |
| Backend | Django 6, Django REST Framework, SimpleJWT, django-filter, Celery |
| Data | SQLite in development, PostgreSQL in production, Redis for the task queue |
| Code execution | Built-in local runner (development only) or [Judge0](https://judge0.com) |
| Live rounds | Jitsi Meet |
| Proctoring | MediaPipe Tasks Vision (face detection), Web Audio (noise level) |
| Documents | ReportLab (PDF offer letters) |

## Project structure

```
skillhire/
├── backend/                 Django REST API
│   ├── config/              settings, URLs, Celery
│   ├── apps/
│   │   ├── accounts/        users, sign-up, login, email verification, candidate profiles
│   │   ├── organizations/   companies, team members, invites, admin verification
│   │   ├── jobs/            jobs, custom application forms, saved jobs, eligibility
│   │   ├── applications/    applications, status history, HR decisions
│   │   ├── assessments/     rounds, questions, attempts, grading, cutoffs, proctoring, code runner
│   │   ├── interviews/      live sessions and scorecards
│   │   ├── offers/          offer templates, PDF letters, accept and decline
│   │   ├── notifications/   in-app and email notifications
│   │   └── core/            shared models, permissions, admin views, demo seed command
│   └── tests/               end-to-end hiring-flow test
├── frontend/                React app
│   └── src/
│       ├── pages/           public, candidate, hr, admin and shared pages
│       ├── components/      UI kit, layouts and feature components
│       └── lib/             API client, auth, forms, formatting
├── docs/screenshots/
├── .env.example             copy to .env
└── docker-compose.yml       optional PostgreSQL and Redis
```

## Getting started

You need **Python 3.12+** and **Node.js 20+**.

### 1. Backend

```bash
git clone https://github.com/Moorthy04/SkillHire.git
cd SkillHire

python3 -m venv .venv
.venv/bin/pip install -r backend/requirements.txt
cp .env.example .env            # then set SECRET_KEY to a long random string

cd backend
../.venv/bin/python manage.py migrate
../.venv/bin/python manage.py seed_demo     # demo companies, jobs, candidates and an open test
../.venv/bin/python manage.py runserver     # http://127.0.0.1:8000
```

### 2. Frontend (in a second terminal)

```bash
cd frontend
npm install
npm run dev                     # http://localhost:5173
```

Open **http://localhost:5173**. The Vite dev server sends `/api` and `/media` requests on to Django.

In development, emails (verification links, invites and notifications) are printed in the Django terminal instead of being sent.

### Demo accounts

Every demo account uses the password `SkillHire@2026`.

| Email | Role | Try this |
|---|---|---|
| `admin@skillhire.dev` | Super Admin | Verify **Orbit Systems** in the company review queue |
| `maya@lumenlabs.io` | HR owner, Lumen Labs | Open **Backend Engineer**: round 1 is running. See results, set the cutoff and finalise |
| `arjun@lumenlabs.io` | Interviewer, Lumen Labs | Live sessions and scorecards |
| `lena@orbitsystems.com` | HR, unverified company | Drafting works; publishing is blocked until the company is verified |
| `riya@example.com` | Candidate | Applications → Backend Engineer → take the open aptitude test |
| `karthik@example.com` | Candidate | Apply to **Graduate Software Engineer** |

Run `python manage.py seed_demo --reset` to restore the demo data at any time.

### Optional: PostgreSQL and Redis

```bash
docker compose up -d            # PostgreSQL on port 5433, Redis on port 6380
```

Then set `DATABASE_URL` and `CELERY_BROKER_URL` in `.env` to match. Set `CELERY_TASK_ALWAYS_EAGER=False` and start a worker:

```bash
cd backend && ../.venv/bin/celery -A config worker -l info
```

## Tests

```bash
cd backend && ../.venv/bin/python manage.py test tests
cd frontend && npm run lint
```

The backend test runs a complete hiring flow through the API, from company sign-up and verification to an accepted offer. Along the way it covers:

- a job with aptitude, coding and interview rounds, and applications to it;
- real code execution against test cases;
- a cutoff with an HR override, and interview scorecards;
- the final selection and the PDF offer letter.

## Configuration

All settings are read from `.env` in the project root. See [.env.example](.env.example).

| Setting | Default | Notes |
|---|---|---|
| `SECRET_KEY` | — | Required. Use a long random string |
| `DEBUG` | `False` | `.env.example` turns it on for development. Keep it off in production |
| `DATABASE_URL` | SQLite file | e.g. `postgres://user:pass@localhost:5432/skillhire` |
| `FRONTEND_URL` | `http://localhost:5173` | Used for links in emails |
| `CELERY_TASK_ALWAYS_EAGER` | `True` | `False` sends tasks through Redis to a Celery worker |
| `CODE_RUNNER` | `local` | `local` runs candidate code directly on the server and is only safe for development. Use `judge0` in production |
| `JUDGE0_URL`, `JUDGE0_API_KEY` | — | A Judge0 CE instance for sandboxed code execution |
| `JITSI_DOMAIN` | `meet.jit.si` | The public server asks the first participant to sign in. Self-host Jitsi or use JaaS in production |
| `EMAIL_BACKEND`, `EMAIL_*` | console | Any SMTP provider |

## Deploying to production

- Use PostgreSQL, Redis and a Celery worker. Set `DEBUG=False` and a strong `SECRET_KEY`, and serve everything over HTTPS.
- Run candidate code through **Judge0**. Never use `CODE_RUNNER=local` on a public server.
- Use a self-hosted Jitsi server or a JaaS account for live rounds.
- Keep résumés, webcam snapshots and offer letters in object storage (S3 or similar).
- Run `python manage.py collectstatic`, build the frontend with `npm run build`, and serve `frontend/dist` from a web server or CDN.

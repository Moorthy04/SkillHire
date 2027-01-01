# Developer guide

How to run SkillHire on your machine, try it with demo data, and deploy it.

## Requirements

- Python 3.12 or newer
- Node.js 20 or newer
- Optional: Docker, to run PostgreSQL and Redis

## Set up

```bash
git clone https://github.com/Moorthy04/SkillHire.git
cd SkillHire

# Backend
python3 -m venv .venv
.venv/bin/pip install -r backend/requirements.txt
# Local settings: .env is not in the repository, so create it
printf 'DEBUG=True\nSECRET_KEY=%s\n' "$(.venv/bin/python -c 'import secrets; print(secrets.token_urlsafe(50))')" > .env

cd backend
../.venv/bin/python manage.py migrate
../.venv/bin/python manage.py seed_demo
../.venv/bin/python manage.py runserver
```

Then start the frontend in a second terminal:

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:5173. The Vite dev server forwards `/api` and `/media` requests to Django on port 8000.

In development, emails are printed in the Django terminal instead of being sent. That includes email verification, password reset links, team invites and notifications.

## Demo data

`seed_demo` creates three companies (Lumen Labs, Kestrel Mobility and Orbit Systems), nine jobs (one a draft, one closed) and 20 candidates. One aptitude test is already open. Every demo account uses the password `SkillHire@2026`.

| Email | Role | Try this |
|---|---|---|
| `admin@skillhire.dev` | Platform admin | Verify **Orbit Systems** in the company review queue |
| `maya@lumenlabs.io` | HR owner, Lumen Labs | Open **Backend Engineer**: round 1 is running. View results, set the cutoff and finalise |
| `arjun@lumenlabs.io` | Interviewer, Lumen Labs | Live sessions and scorecards |
| `lena@orbitsystems.com` | HR, unverified company | Drafting works; publishing waits for verification |
| `riya@example.com` | Candidate | Take the open aptitude test for Backend Engineer |
| `karthik@example.com` | Candidate | Apply to **Graduate Software Engineer** |

Restore the demo data at any time:

```bash
../.venv/bin/python manage.py seed_demo --reset
```

## Tests

```bash
cd backend && ../.venv/bin/python manage.py test tests
cd frontend && npm run lint
```

The backend test drives a complete hiring flow through the API, from company sign-up to an accepted offer:

- company sign-up and verification;
- a job with aptitude, coding and interview rounds, and applications to it;
- real code execution against test cases;
- a cutoff with an HR override, and interview scorecards;
- the final selection, the PDF offer and its acceptance.

## PostgreSQL and Redis (optional)

```bash
docker compose up -d            # PostgreSQL on port 5433, Redis on port 6380
```

Set `DATABASE_URL` and `CELERY_BROKER_URL` in `.env` to match, set `CELERY_TASK_ALWAYS_EAGER=False`, and start a worker:

```bash
cd backend && ../.venv/bin/celery -A config worker -l info
cd backend && ../.venv/bin/celery -A config beat -l info    # deadline reminders, every 5 minutes
```

Without Celery, run `python manage.py send_reminders` from cron every few minutes instead. It emails anyone who hasn't started a test that closes within a day, once.

## Configuration

All settings are read from `.env` in the project root. It is not in the repository: the setup step above creates it with `DEBUG` and `SECRET_KEY`, and every other setting has a development default. Add a line for any setting you want to change.

| Setting | Default | Notes |
|---|---|---|
| `SECRET_KEY` | — | Required |
| `DEBUG` | `False` | Set `True` for development |
| `ALLOWED_HOSTS` | `localhost,127.0.0.1` | Comma-separated |
| `CORS_ALLOWED_ORIGINS` | `http://localhost:5173,http://127.0.0.1:5173` | Comma-separated |
| `DATABASE_URL` | SQLite file | e.g. `postgres://user:pass@localhost:5432/skillhire` |
| `FRONTEND_URL` | `http://localhost:5173` | Used for links in emails |
| `CELERY_TASK_ALWAYS_EAGER` | `True` | `False` sends background work through Redis to a Celery worker |
| `CELERY_BROKER_URL` | `redis://localhost:6379/0` | Used when `CELERY_TASK_ALWAYS_EAGER=False` |
| `CODE_RUNNER` | `auto` | `auto` uses Judge0 if `JUDGE0_URL` is set, else Piston if `PISTON_URL` is set, else `local`. `local` runs candidate code directly on the server and is for development only |
| `JUDGE0_URL`, `JUDGE0_API_KEY` | — | A Judge0 CE server from `runner/`, or `https://judge0-ce.p.rapidapi.com` with a RapidAPI key |
| `PISTON_URL`, `PISTON_API_KEY` | — | A Piston server from `runner/`, for hosts where Judge0 can't run (cgroup v2) |
| `SQL_POSTGRES_URL`, `SQL_MYSQL_URL`, `SQL_MSSQL_URL`, `SQL_ORACLE_URL` | — | Admin URLs of the dedicated SQL sandboxes from `runner/`. SQLite problems need nothing |
| `PANDAS_RUNNER_URL` | — | The pandas sandbox from `runner/`, e.g. `unix:///path/to/runner/pandas/run/pandas.sock` |
| `JITSI_DOMAIN` | `meet.jit.si` | The public server asks the first participant to sign in. Self-host Jitsi or use JaaS in production |
| `EMAIL_BACKEND`, `EMAIL_*` | console | Any SMTP provider |

## Deploying

- Use PostgreSQL, Redis, a Celery worker and Celery beat (or the `send_reminders` cron above). Set `DEBUG=False` and a strong `SECRET_KEY`, and serve everything over HTTPS.
- Start the code runner in `runner/` (see [runner/README.md](../runner/README.md)) and point SkillHire at it. Every language and database is offered whatever the server has installed; the runner is what executes them. Never use `CODE_RUNNER=local` on a public server.
- Use a self-hosted Jitsi server or a JaaS account for live rounds.
- Keep résumés, webcam snapshots and offer letters in object storage such as S3.
- Run `python manage.py collectstatic`, build the frontend with `npm run build`, and serve `frontend/dist` from a web server or CDN.

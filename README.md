<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/brand/logo-dark.png">
    <img src="docs/brand/logo-light.png" alt="SkillHire" width="320">
  </picture>
</p>

<h3 align="center">The whole hiring process, on one platform.</h3>

<p align="center">
  Post the job. Run every round. Send the offer.<br>
  SkillHire connects companies and candidates from the first application to the signed offer letter.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Django-6-0C4B33?logo=django&logoColor=white" alt="Django">
  <img src="https://img.shields.io/badge/React-19-149ECA?logo=react&logoColor=white" alt="React">
  <img src="https://img.shields.io/badge/Tailwind_CSS-4-38BDF8?logo=tailwindcss&logoColor=white" alt="Tailwind CSS">
  <img src="https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white" alt="Vite">
</p>

![SkillHire](docs/screenshots/landing.png)

## Why SkillHire

Hiring usually means juggling tools: a job board to collect applications, an ATS to track them, a test platform for aptitude and coding, a video app for interviews, and a word processor for the offer letter. Every hand-off between tools loses context, and candidates are left guessing where they stand.

SkillHire puts every step in one place:

- **Companies** design their own pipeline once and run it for every applicant.
- **Candidates** see exactly which round they are in and what comes next.
- **Every decision** is based on scores and evidence recorded on the platform.

## How hiring works

```
 Post a job ──▶ Candidates apply ──▶ Round 1 ──▶ Cutoff ──▶ Round 2 ──▶ … ──▶ Final decision ──▶ Offer letter
```

1. **The company joins.** HR signs up with a company email and invites their team. A platform admin verifies the company before any of its jobs can go live.
2. **HR posts a job.** It covers the description, eligibility, skills, salary and deadline, plus a custom application form with any questions and file uploads the role needs.
3. **HR designs the pipeline.** They choose the rounds, their order, the questions or tasks for each one, and the cutoff that decides who moves on.
4. **Candidates find the job and apply.** HR is notified for every application.
5. **Each round runs on SkillHire.** Tests run in a proctored test room. Live rounds happen over video with screen sharing.
6. **Cutoffs decide who moves on.** HR previews the result, adjusts it if needed, and finalises the round. Qualified candidates are invited to the next round automatically.
7. **HR makes the final decision.** Each remaining candidate is marked *Selected*, *Rejected* or *On hold*.
8. **The offer goes out.** It's a PDF letter generated from the company's template. The candidate accepts or declines it on the platform.

Everyone is notified at every step, in the app and by email.

## Rounds

| Round | What happens |
|---|---|
| **Aptitude test** | Timed multiple-choice questions, with optional negative marking and shuffled order. Scored instantly. |
| **Technical MCQ** | Subject questions with single or multiple correct answers. |
| **Coding** | Programming problems solved in a built-in editor in Python, JavaScript, C, C++ or Java. Solutions run against hidden test cases, and partial solutions earn partial credit. |
| **Live practical** | A video call where the candidate shares their screen and solves a task live. The interviewer reveals the task when ready and scores it on a rubric. |
| **Interview** | A one-on-one video interview, scored on the company's own rubric. |

A test runs one of two ways:

- **Submit by a deadline.** HR assigns the test today and gives candidates, say, three days. Each candidate starts whenever they like before the deadline, and the timer runs once they begin. They're told when to start by to get the full time, and anyone who hasn't started is reminded a day before it closes. If HR moves the deadline, candidates are told and running timers stretch to match.
- **Fixed start.** Everyone starts at the same time. HR sets a grace period for late entry: with a 9:00 start and 30 minutes of grace, candidates can join up to 9:30 and are turned away from 9:31. Everyone finishes at the same time.

If one candidate needs longer (a power cut, an exam, a bad connection), HR gives them their own deadline from the round's results. They can start any time before it and get the full timer, and a timer already running stretches to match. The round can't be finalised until that extra time runs out or HR takes it back.

Tests show one question at a time, with a question palette that marks every question as answered, not answered, not visited or marked for review. Answers and review marks save as the candidate goes, so a dropped connection loses nothing.

Cutoffs can be a **minimum score**, the **top N** candidates or the **top percentile**. Candidates who tie at the boundary all move on, and HR can override any single result before the round is finalised. Candidates are told whether they qualified, never other people's scores.

## Fair, transparent proctoring

![Proctored test room](docs/screenshots/proctored-test.png)

Tests are taken in a focused, full-screen test room. During the test, SkillHire:

- notices when the candidate leaves full screen or switches tabs;
- blocks copy and paste;
- watermarks the test with the candidate's name and email, blanks it on screenshot shortcuts and whenever another window has focus, and blocks printing;
- takes a periodic webcam snapshot;
- checks for no face or more than one face, with detection running on the candidate's own device;
- notices sustained background noise.

Candidates see these rules and agree to them before they start. Each event is recorded as a flag for the hiring team to review. **No one is failed automatically.** A flag is evidence for a person to judge, not a verdict.

HR can also set a violation limit, such as "auto-submit after 3 violations". Only what the candidate does counts: leaving the test, copying, pasting and screenshots. Camera and microphone flags never do, since they misfire too easily. Candidates see "warning 2 of 3" as they go, and an auto-submitted test is still scored and marked as such for the team.

## Built for each side

<table>
<tr>
<td width="50%" valign="top">

**Job seekers**
- One profile with résumé, skills, experience, education, achievements, featured work and links to any platform (GitHub, LinkedIn, LeetCode and more)
- Search and filter jobs, and save them for later
- Apply through each company's own form
- Clear progress on every application
- Take tests and join live rounds without leaving the site
- Receive, read and accept offer letters

</td>
<td width="50%" valign="top">

**Hiring teams**
- Company workspace with owner, recruiter and interviewer roles
- Job posts with custom application forms
- Pipeline builder with a question bank for every round
- Results, rankings, cutoffs and overrides
- Interview scheduling, live rooms and scorecards
- Offer templates and PDF offer letters
- A dashboard that sums up the day in one sentence, with applicant trends, today's sessions and every job's stages at a glance
- A board for every job, and live notices when candidates apply, finish a test or answer an offer

</td>
</tr>
<tr>
<td colspan="2" valign="top">

**Everyone.** Light and dark appearance, or match the system, from the sun and moon button in the bar.

**Platform admin.** Verifies companies, manages users, takes down jobs that break the rules, and reads an activity log of every admin action, sign-up, application move, test alert and email, failed sends included.

</td>
</tr>
</table>

## Small touches

- **Canvas tints.** In light mode, the ink drop in the bar switches the background between six soft tints: silver, mint, lilac, peach, sky and rose. The new colour spreads out from where you clicked, and the choice is remembered.
- **Ink in the margins.** Highlighter strokes, felt-tip underlines and handwritten notes with arrows point out what matters: the step a candidate is on, the top rank in a round's results, an empty board waiting for its first applicant. Selected text gets the same highlighter.
- **Skeletons, not spinners.** Every page loads as a skeleton shaped like the content it will hold, and busy buttons shimmer instead of spinning.
- **Glass.** The sidebar floats as a pane of glass, and the top bar and notification center are translucent layers that content scrolls under.

## A look inside

<table>
<tr>
<td width="50%"><img src="docs/screenshots/jobs.png" alt="Job search"><p align="center"><sub>Job search</sub></p></td>
<td width="50%"><img src="docs/screenshots/candidate-home.png" alt="Candidate home"><p align="center"><sub>Candidate home: what's next and every application's progress</sub></p></td>
</tr>
<tr>
<td width="50%"><img src="docs/screenshots/hr-dashboard.png" alt="HR dashboard"><p align="center"><sub>HR dashboard: the day in one sentence</sub></p></td>
<td width="50%"><img src="docs/screenshots/hr-pipeline.png" alt="Hiring pipeline"><p align="center"><sub>A job's pipeline, round by round</sub></p></td>
</tr>
</table>

## Platform rules

- HR accounts need a company email address; personal email domains are refused.
- A company can draft jobs right away but publishes only after it is verified.
- A rejected candidate can apply to the same company again after 180 days.
- Every status change on an application is recorded with who made it and when.

## Under the hood

SkillHire is a **Django REST API** with a **React** single-page app on top.

| Area | Technology |
|---|---|
| Frontend | React 19, Vite, Tailwind CSS 4, TanStack Query, React Router, React Hook Form + Zod, Motion, View Transitions |
| Backend | Django 6, Django REST Framework, JWT authentication, Celery for background work |
| Database | PostgreSQL (SQLite for development) |
| Code execution | Sandboxed runs through [Judge0](https://judge0.com) |
| Live rounds | Jitsi Meet video with screen sharing |
| Proctoring | MediaPipe face detection and Web Audio, both in the browser |
| Offer letters | PDFs generated with ReportLab |

```
skillhire/
├── backend/     Django API: accounts, organizations, jobs, applications,
│                assessments, interviews, offers, notifications
├── frontend/    React app: public site, candidate, HR and admin areas
└── docs/        screenshots, brand assets and the developer guide
```

## Run it locally

You need Python 3.12 or newer and Node.js 20 or newer. SQLite, inline background tasks and the local code runner are the defaults, so nothing else is required. To run every language and SQL engine, start the sandboxed runner in [runner/](runner/README.md).

**1. Backend**, in one terminal:

```bash
git clone https://github.com/Moorthy04/SkillHire.git
cd SkillHire

python3 -m venv .venv
.venv/bin/pip install -r backend/requirements.txt

# .env is not in the repository: create it with a random secret key
printf 'DEBUG=True\nSECRET_KEY=%s\n' "$(.venv/bin/python -c 'import secrets; print(secrets.token_urlsafe(50))')" > .env

cd backend
../.venv/bin/python manage.py migrate
../.venv/bin/python manage.py seed_demo      # optional demo companies, jobs and candidates
../.venv/bin/python manage.py runserver
```

**2. Frontend**, in a second terminal:

```bash
cd frontend
npm install
npm run dev
```

**3. Open** http://localhost:5173 and sign in with a demo account, such as `maya@lumenlabs.io` (HR) or `riya@example.com` (candidate). Every demo account uses the password `SkillHire@2026`. Emails, such as verification and password reset links, are printed in the backend terminal.

The **[developer guide](docs/DEVELOPMENT.md)** covers the rest: every demo account, tests, PostgreSQL and Redis, settings and deploying.

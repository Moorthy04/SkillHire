# SkillHire code runner

Candidates can write in any of SkillHire's 33 languages, and answer database problems in MySQL, PostgreSQL, MS SQL Server, Oracle, SQLite or pandas, whatever is installed on their own computer or on the machine running Django. As on LeetCode or HackerRank, the code runs on an execution service. This folder starts that service with Docker.

| Profile | Starts | Needed for |
| --- | --- | --- |
| `judge0` | [Judge0 CE](https://github.com/judge0/judge0) 1.13.1, with every language preinstalled | Coding problems (recommended) |
| `piston` | [Piston](https://github.com/engineer-man/piston), languages installed by `./install-piston.py` | Coding problems, on hosts where Judge0 can't run |
| `sql` | PostgreSQL 17, MySQL 8.4, SQL Server 2022 Express and Oracle Database 23 Free | SQL problems on those engines |
| `pandas` | SkillHire's pandas sandbox (`pandas/`) | pandas problems |

SQLite problems need nothing: they run inside SkillHire.

## Start it

You need Docker with Compose. On the server that runs SkillHire:

```bash
cd runner
export SANDBOX_PASSWORD='Pick-a-strong-one-9'   # SQL sandbox admin password (upper, lower and digits)
# First edit judge0.conf: change AUTHN_TOKEN and both passwords.
docker compose --profile judge0 --profile sql --profile pandas up -d
```

Then add these lines to SkillHire's `.env` (the root one) and restart the backend:

```bash
CODE_RUNNER=auto                                  # the default: Judge0, else Piston, else local
JUDGE0_URL=http://localhost:2358
JUDGE0_API_KEY=change-me-judge0-token             # AUTHN_TOKEN from judge0.conf

SQL_POSTGRES_URL=postgresql://postgres:Pick-a-strong-one-9@localhost:5434/postgres
SQL_MYSQL_URL=mysql://root:Pick-a-strong-one-9@localhost:3307/
SQL_MSSQL_URL=mssql://sa:Pick-a-strong-one-9@localhost:1434/
SQL_ORACLE_URL=oracle://system:Pick-a-strong-one-9@localhost:1522/FREEPDB1
PANDAS_RUNNER_URL=unix:///absolute/path/to/SkillHire/runner/pandas/run/pandas.sock
```

Install the Python drivers once (`pip install -r backend/requirements.txt` includes them). Oracle takes a minute or two to start the first time, and SQL Server needs about 2 GB of memory.

To check: open any coding or database question as HR. Languages and databases that can't run yet have a dot and a warning. `GET /api/runner/` returns the same status as JSON.

## Judge0 or Piston?

Judge0 1.13 sandboxes code with the original Linux control groups (cgroup v1). Ubuntu 22.04 and later, Debian 12 and most current distributions use cgroup v2 by default, and on those Judge0's workers start but every submission fails. Check with:

```bash
stat -fc %T /sys/fs/cgroup     # "cgroup2fs" means v2, "tmpfs" means v1
```

On a v2 host, either switch the host to v1 (add `systemd.unified_cgroup_hierarchy=0` to `GRUB_CMDLINE_LINUX` in `/etc/default/grub`, run `sudo update-grub` and reboot, as the [Judge0 1.13.1 release notes](https://github.com/judge0/judge0/releases/tag/v1.13.1) describe), or use Piston:

```bash
docker compose --profile piston up -d
./install-piston.py            # the packages for SkillHire's languages; --all installs every one
```

and set `PISTON_URL=http://localhost:2000` instead of `JUDGE0_URL`.

### No server at all

Judge0 is also offered as a hosted service on RapidAPI. Set `JUDGE0_URL=https://judge0-ce.p.rapidapi.com` and `JUDGE0_API_KEY` to your RapidAPI key: SkillHire sends the RapidAPI headers when the URL is on rapidapi.com. Candidate code then leaves your infrastructure, so check that suits your privacy policy.

## How the sandboxes keep candidates apart

- **Code:** Judge0 and Piston run each submission in an isolated sandbox with no network and CPU, memory and process limits.
- **SQL:** each server is dedicated to SkillHire and holds no real data. For every submission SkillHire creates a throwaway user that owns a throwaway schema (a database on MySQL and SQL Server), runs the candidate's query as that user with a statement timeout, then drops both. On PostgreSQL the query is sent as a single prepared statement, and each test case runs in a transaction that is always rolled back.
- **pandas:** the container has no network, a read-only filesystem, no Linux capabilities and a process cap. Each run is a fresh Python process with CPU, memory and file-size limits. SkillHire talks to it through a Unix socket in `pandas/run`.

Keep the published ports on `127.0.0.1` (as they are here) or on a private network: the runner must never be reachable from the internet.

## Local development without Docker

With no runner configured, `CODE_RUNNER=auto` falls back to running code directly on your machine, for the languages whose compilers you have installed. That is not a sandbox, so never use it on a server anyone else can reach. SQLite problems always work, and pandas problems work locally if `python3 -c "import pandas"` does.

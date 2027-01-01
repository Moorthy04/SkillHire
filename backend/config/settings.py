"""SkillHire Django settings. Every deploy-specific value comes from the root .env file."""

from datetime import timedelta
from pathlib import Path

import environ

BASE_DIR = Path(__file__).resolve().parent.parent
PROJECT_ROOT = BASE_DIR.parent

env = environ.Env(
    DEBUG=(bool, False),
    ALLOWED_HOSTS=(list, ["localhost", "127.0.0.1"]),
    CORS_ALLOWED_ORIGINS=(list, ["http://localhost:5173", "http://127.0.0.1:5173"]),
    CELERY_TASK_ALWAYS_EAGER=(bool, True),
    CODE_RUNNER=(str, "auto"),
)
environ.Env.read_env(PROJECT_ROOT / ".env")

SECRET_KEY = env("SECRET_KEY")
DEBUG = env("DEBUG")
ALLOWED_HOSTS = env("ALLOWED_HOSTS")

INSTALLED_APPS = [
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
    "rest_framework",
    "rest_framework_simplejwt",
    "corsheaders",
    "django_filters",
    "apps.core",
    "apps.accounts",
    "apps.organizations",
    "apps.jobs",
    "apps.applications",
    "apps.assessments",
    "apps.interviews",
    "apps.offers",
    "apps.notifications",
]

MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    "corsheaders.middleware.CorsMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]

ROOT_URLCONF = "config.urls"

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [BASE_DIR / "templates"],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ],
        },
    },
]

WSGI_APPLICATION = "config.wsgi.application"

DATABASES = {"default": env.db("DATABASE_URL", default=f"sqlite:///{BASE_DIR / 'db.sqlite3'}")}

AUTH_USER_MODEL = "accounts.User"

AUTH_PASSWORD_VALIDATORS = [
    {"NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator"},
    {"NAME": "django.contrib.auth.password_validation.MinimumLengthValidator"},
    {"NAME": "django.contrib.auth.password_validation.CommonPasswordValidator"},
    {"NAME": "django.contrib.auth.password_validation.NumericPasswordValidator"},
]

LANGUAGE_CODE = "en-us"
TIME_ZONE = env("TIME_ZONE", default="Asia/Kolkata")
USE_I18N = True
USE_TZ = True

STATIC_URL = "static/"
STATIC_ROOT = BASE_DIR / "staticfiles"
MEDIA_URL = "/media/"
MEDIA_ROOT = BASE_DIR / "media"

DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"

REST_FRAMEWORK = {
    "DEFAULT_AUTHENTICATION_CLASSES": ["rest_framework_simplejwt.authentication.JWTAuthentication"],
    "DEFAULT_PERMISSION_CLASSES": ["rest_framework.permissions.IsAuthenticated"],
    "DEFAULT_FILTER_BACKENDS": [
        "django_filters.rest_framework.DjangoFilterBackend",
        "rest_framework.filters.SearchFilter",
        "rest_framework.filters.OrderingFilter",
    ],
    "DEFAULT_PAGINATION_CLASS": "apps.core.pagination.StandardPagination",
    "PAGE_SIZE": 20,
    "EXCEPTION_HANDLER": "apps.core.exceptions.api_exception_handler",
}

SIMPLE_JWT = {
    "ACCESS_TOKEN_LIFETIME": timedelta(minutes=30),
    "REFRESH_TOKEN_LIFETIME": timedelta(days=7),
    "ROTATE_REFRESH_TOKENS": True,
    # Signing in stamps last_login, which the admin's user list shows as "Last seen".
    "UPDATE_LAST_LOGIN": True,
}

CORS_ALLOWED_ORIGINS = env("CORS_ALLOWED_ORIGINS")

FRONTEND_URL = env("FRONTEND_URL", default="http://localhost:5173")

EMAIL_BACKEND = env("EMAIL_BACKEND", default="django.core.mail.backends.console.EmailBackend")
EMAIL_HOST = env("EMAIL_HOST", default="")
EMAIL_PORT = env.int("EMAIL_PORT", default=587)
EMAIL_HOST_USER = env("EMAIL_HOST_USER", default="")
EMAIL_HOST_PASSWORD = env("EMAIL_HOST_PASSWORD", default="")
EMAIL_USE_TLS = env.bool("EMAIL_USE_TLS", default=True)
DEFAULT_FROM_EMAIL = env("DEFAULT_FROM_EMAIL", default="SkillHire <no-reply@skillhire.local>")

CELERY_TASK_ALWAYS_EAGER = env("CELERY_TASK_ALWAYS_EAGER")
# Inline tasks never need a broker, so don't touch Redis at all in that mode.
CELERY_BROKER_URL = "memory://" if CELERY_TASK_ALWAYS_EAGER else env("CELERY_BROKER_URL", default="redis://localhost:6379/0")
CELERY_TASK_EAGER_PROPAGATES = True
CELERY_TIMEZONE = TIME_ZONE
# Run by `celery -A config beat`. Without a worker, `python manage.py send_reminders` on a cron does the same.
CELERY_BEAT_SCHEDULE = {
    "deadline-reminders": {"task": "apps.assessments.tasks.send_deadline_reminders", "schedule": 300},
}

# Code execution for coding rounds (apps/assessments/runner.py). "auto" uses Judge0 when JUDGE0_URL is set, else
# Piston when PISTON_URL is set, else local processes (development only). runner/ starts Judge0 or Piston.
CODE_RUNNER = env("CODE_RUNNER")
JUDGE0_URL = env("JUDGE0_URL", default="")
JUDGE0_API_KEY = env("JUDGE0_API_KEY", default="")
PISTON_URL = env("PISTON_URL", default="")
PISTON_API_KEY = env("PISTON_API_KEY", default="")

# Database problems (apps/assessments/data_runner.py). SQLite always works. Each URL is an administrator account on a
# dedicated sandbox server (runner/ starts them): SkillHire creates a throwaway user and schema per submission there.
SQL_POSTGRES_URL = env("SQL_POSTGRES_URL", default="")  # postgresql://postgres:pw@localhost:5434/postgres
SQL_MYSQL_URL = env("SQL_MYSQL_URL", default="")  # mysql://root:pw@localhost:3307/
SQL_MSSQL_URL = env("SQL_MSSQL_URL", default="")  # mssql://sa:pw@localhost:1434/
SQL_ORACLE_URL = env("SQL_ORACLE_URL", default="")  # oracle://system:pw@localhost:1522/FREEPDB1
# The pandas sandbox from runner/pandas: unix:///path/to/runner/pandas/run/pandas.sock or http://host:port.
PANDAS_RUNNER_URL = env("PANDAS_RUNNER_URL", default="")

JITSI_DOMAIN = env("JITSI_DOMAIN", default="meet.jit.si")

# Domains that cannot be used for company verification.
FREE_EMAIL_DOMAINS = {
    "gmail.com", "yahoo.com", "outlook.com", "hotmail.com", "live.com", "icloud.com",
    "aol.com", "proton.me", "protonmail.com", "yandex.com", "zoho.com", "gmx.com", "mail.com",
    "rediffmail.com", "yahoo.co.in",
}

REAPPLY_COOLDOWN_DAYS = 180

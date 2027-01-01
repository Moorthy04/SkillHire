"""Fill the activity log from what the database already knows: sign-ups, companies, application moves, test alerts."""

from django.db import migrations

STATUS = {
    "applied": "Applied", "in_progress": "In rounds", "final_review": "Final review", "selected": "Selected",
    "on_hold": "On hold", "rejected": "Not selected", "not_qualified": "Not qualified", "offered": "Offer sent",
    "hired": "Offer accepted", "offer_declined": "Offer declined", "withdrawn": "Withdrawn",
}
ROLES = {"candidate": "Candidate", "hr": "Company HR", "super_admin": "Super Admin"}
ALERTS = {
    "tab_hidden": "Left the test tab", "window_blur": "Switched to another window", "fullscreen_exit": "Exited full screen",
    "copy": "Tried to copy", "paste": "Tried to paste", "no_face": "No face visible",
    "multiple_faces": "More than one face", "noise": "Background voices or noise", "camera_off": "Camera stopped",
    "screenshot": "Tried to take a screenshot",
}


def name(user):
    return f"{user.first_name} {user.last_name}".strip() or user.email


def backfill(apps, schema_editor):
    Log = apps.get_model("core", "ActivityLog")
    if Log.objects.exists():
        return
    rows = []

    def add(at, **fields):
        rows.append((at, Log(**fields)))

    for user in apps.get_model("accounts", "User").objects.all():
        add(user.date_joined, kind="account", verb="joined", summary=f"{name(user)} signed up as {ROLES.get(user.role, user.role)}",
            actor_id=user.pk, actor_label=user.email, target_type="user", target_id=user.pk, detail=user.email)
    for company in apps.get_model("organizations", "Company").objects.all():
        add(company.created_at, kind="company", verb="registered", summary=f"{company.name} registered a company account",
            target_type="company", target_id=company.pk, detail=company.domain, link="/admin/companies")
    for change in apps.get_model("applications", "StatusChange").objects.select_related(
            "application__candidate", "application__job__company", "changed_by"):
        app = change.application
        new = STATUS.get(change.to_status, change.to_status)
        moved = f"{STATUS.get(change.from_status, change.from_status)} → {new}" if change.from_status else new
        add(change.created_at, kind="application", verb=change.to_status,
            summary=f"{name(app.candidate)} · {app.job.title} ({app.job.company.name}): {moved}"[:300],
            actor_id=change.changed_by_id, actor_label=change.changed_by.email if change.changed_by else "",
            target_type="application", target_id=app.pk, detail=change.note)
    for event in apps.get_model("assessments", "ProctorEvent").objects.exclude(kind="snapshot").select_related(
            "attempt__round", "attempt__application__candidate"):
        person = event.attempt.application.candidate
        add(event.created_at, kind="proctoring", verb=event.kind,
            summary=f"{name(person)} · {event.attempt.round.title}: {ALERTS.get(event.kind, event.kind)}"[:300],
            actor_id=person.pk, actor_label=person.email, target_type="attempt", target_id=event.attempt_id,
            detail=event.detail)

    created = Log.objects.bulk_create([log for _, log in rows], batch_size=500)
    for (at, _), log in zip(rows, created):
        log.created_at = at
    Log.objects.bulk_update(created, ["created_at"], batch_size=500)


class Migration(migrations.Migration):
    dependencies = [
        ("core", "0001_activity_log"),
        ("accounts", "0003_profile_links_featured_achievements"),
        ("organizations", "0002_company_hiring_email"),
        ("applications", "0004_roundprogress_extended_until"),
        ("assessments", "0007_database_problems"),
    ]

    operations = [migrations.RunPython(backfill, migrations.RunPython.noop)]

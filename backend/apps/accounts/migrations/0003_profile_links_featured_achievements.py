from django.db import migrations, models


def gather_links(apps, schema_editor):
    """Fold the three fixed link fields into the open-ended list, GitHub first."""
    CandidateProfile = apps.get_model("accounts", "CandidateProfile")
    for profile in CandidateProfile.objects.all():
        urls = [u for u in (profile.github_url, profile.linkedin_url, profile.portfolio_url) if u]
        if urls:
            profile.links = urls
            profile.save(update_fields=["links"])


def spread_links(apps, schema_editor):
    CandidateProfile = apps.get_model("accounts", "CandidateProfile")
    for profile in CandidateProfile.objects.exclude(links=[]):
        for url in profile.links:
            field = ("github_url" if "github.com" in url else "linkedin_url" if "linkedin.com" in url
                     else "portfolio_url")
            if not getattr(profile, field):
                setattr(profile, field, url)
        profile.save(update_fields=["github_url", "linkedin_url", "portfolio_url"])


class Migration(migrations.Migration):
    dependencies = [("accounts", "0002_recruiter_profile")]

    operations = [
        migrations.AddField("candidateprofile", "links", models.JSONField(blank=True, default=list)),
        migrations.AddField("candidateprofile", "achievements", models.JSONField(blank=True, default=list)),
        migrations.AddField("candidateprofile", "featured", models.JSONField(blank=True, default=list)),
        migrations.RunPython(gather_links, spread_links),
        migrations.RemoveField("candidateprofile", "github_url"),
        migrations.RemoveField("candidateprofile", "linkedin_url"),
        migrations.RemoveField("candidateprofile", "portfolio_url"),
    ]

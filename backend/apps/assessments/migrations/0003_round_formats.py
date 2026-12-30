from django.db import migrations, models

OLD_TEST_TYPES = ("aptitude", "mcq", "coding")


def to_formats(apps, schema_editor):
    Round = apps.get_model("assessments", "Round")
    Round.objects.filter(round_type__in=OLD_TEST_TYPES).update(round_type="test")


def to_types(apps, schema_editor):
    Round = apps.get_model("assessments", "Round")
    Round.objects.filter(round_type="test").update(round_type="mcq")


class Migration(migrations.Migration):
    dependencies = [("assessments", "0002_answer_marked_visited")]

    operations = [
        migrations.AlterField(
            model_name="round",
            name="round_type",
            field=models.CharField(
                choices=[("test", "Online test"), ("interview", "Interview"), ("live_practical", "Live practical")],
                default="test",
                max_length=16,
            ),
        ),
        migrations.AddField(
            model_name="round",
            name="interviewer_guide",
            field=models.TextField(blank=True, help_text="Interview kit: what to cover and how to score"),
        ),
        migrations.RunPython(to_formats, to_types),
    ]

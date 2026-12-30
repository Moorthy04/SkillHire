from django.contrib import admin

from .models import LiveSession


@admin.register(LiveSession)
class LiveSessionAdmin(admin.ModelAdmin):
    list_display = ["application", "round", "interviewer", "scheduled_at", "status", "total_score"]
    list_filter = ["status"]

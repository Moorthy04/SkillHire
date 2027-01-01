from django.contrib import admin

from .models import Application, RoundProgress, StatusChange


class ProgressInline(admin.TabularInline):
    model = RoundProgress
    extra = 0


@admin.register(Application)
class ApplicationAdmin(admin.ModelAdmin):
    list_display = ["candidate", "job", "status", "current_round", "created_at"]
    list_filter = ["status"]
    search_fields = ["candidate__email", "job__title"]
    inlines = [ProgressInline]


@admin.register(StatusChange)
class StatusChangeAdmin(admin.ModelAdmin):
    list_display = ["created_at", "application", "from_status", "to_status", "round", "changed_by", "note"]
    list_filter = ["to_status"]
    search_fields = ["application__candidate__email", "application__job__title", "changed_by__email", "note"]
    date_hierarchy = "created_at"

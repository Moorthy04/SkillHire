from django.contrib import admin

from .models import ApplicationField, Job


class FieldInline(admin.TabularInline):
    model = ApplicationField
    extra = 0


@admin.register(Job)
class JobAdmin(admin.ModelAdmin):
    list_display = ["title", "company", "status", "employment_type", "deadline", "published_at"]
    list_filter = ["status", "employment_type", "work_mode"]
    search_fields = ["title", "company__name"]
    inlines = [FieldInline]

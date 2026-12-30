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


admin.site.register(StatusChange)

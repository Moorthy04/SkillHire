from django.contrib import admin

from .models import Attempt, ProctorEvent, Question, Round, TestCase


class TestCaseInline(admin.TabularInline):
    model = TestCase
    extra = 0


@admin.register(Round)
class RoundAdmin(admin.ModelAdmin):
    list_display = ["__str__", "round_type", "status", "opens_at", "closes_at"]
    list_filter = ["round_type", "status"]


@admin.register(Question)
class QuestionAdmin(admin.ModelAdmin):
    list_display = ["__str__", "round", "kind", "marks"]
    inlines = [TestCaseInline]


@admin.register(Attempt)
class AttemptAdmin(admin.ModelAdmin):
    list_display = ["application", "round", "status", "score", "max_score", "flag_count"]


@admin.register(ProctorEvent)
class ProctorEventAdmin(admin.ModelAdmin):
    list_display = ["created_at", "attempt", "kind", "detail"]
    list_filter = ["kind"]
    search_fields = ["attempt__application__candidate__email", "detail"]
    date_hierarchy = "created_at"

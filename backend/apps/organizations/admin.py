from django.contrib import admin

from .models import Company, CompanyInvite, CompanyMember


class CompanyMemberInline(admin.TabularInline):
    model = CompanyMember
    raw_id_fields = ["user"]
    extra = 0


@admin.register(Company)
class CompanyAdmin(admin.ModelAdmin):
    list_display = ["name", "domain", "status", "city", "created_at"]
    list_filter = ["status"]
    search_fields = ["name", "domain"]
    inlines = [CompanyMemberInline]


admin.site.register(CompanyInvite)

from django.contrib import admin

from .models import Offer, OfferTemplate

admin.site.register(OfferTemplate)


@admin.register(Offer)
class OfferAdmin(admin.ModelAdmin):
    list_display = ["application", "ctc", "status", "sent_at", "respond_by"]
    list_filter = ["status"]

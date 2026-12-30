from django.urls import path
from rest_framework.routers import DefaultRouter

from . import views

router = DefaultRouter()
router.register("company/members", views.CompanyMemberViewSet, basename="company-member")
router.register("company/invites", views.CompanyInviteViewSet, basename="company-invite")
router.register("admin/companies", views.AdminCompanyViewSet, basename="admin-company")

urlpatterns = [
    path("company/", views.MyCompanyView.as_view()),
    path("companies/<slug:slug>/", views.PublicCompanyView.as_view()),
    *router.urls,
]

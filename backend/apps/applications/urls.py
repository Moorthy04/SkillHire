from django.urls import path
from rest_framework.routers import DefaultRouter

from . import views

router = DefaultRouter()
router.register("applications", views.CandidateApplicationViewSet, basename="application")
router.register("hr/applications", views.HRApplicationViewSet, basename="hr-application")

urlpatterns = [
    path("hr/dashboard/", views.HRDashboardView.as_view()),
    path("hr/profile/", views.HRProfileView.as_view()),
    *router.urls,
]

from django.urls import path
from rest_framework.routers import DefaultRouter

from . import views

router = DefaultRouter()
router.register("admin/users", views.AdminUserViewSet, basename="admin-user")
router.register("admin/jobs", views.AdminJobViewSet, basename="admin-job")
router.register("admin/activity", views.AdminActivityViewSet, basename="admin-activity")

urlpatterns = [
    path("health/", views.HealthView.as_view()),
    path("stats/", views.PublicStatsView.as_view()),
    path("admin/stats/", views.AdminStatsView.as_view()),
    *router.urls,
]

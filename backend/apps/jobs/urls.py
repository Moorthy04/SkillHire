from rest_framework.routers import DefaultRouter

from . import views

router = DefaultRouter()
router.register("hr/jobs", views.HRJobViewSet, basename="hr-job")
router.register("jobs", views.PublicJobViewSet, basename="job")

urlpatterns = router.urls

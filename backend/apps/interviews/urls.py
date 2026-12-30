from rest_framework.routers import DefaultRouter

from . import views

router = DefaultRouter()
router.register("hr/sessions", views.HRSessionViewSet, basename="hr-session")
router.register("sessions", views.CandidateSessionViewSet, basename="session")

urlpatterns = router.urls

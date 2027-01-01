from django.urls import path
from rest_framework.routers import DefaultRouter

from . import views

router = DefaultRouter()
router.register("hr/rounds", views.HRRoundViewSet, basename="hr-round")
router.register("hr/questions", views.HRQuestionViewSet, basename="hr-question")
router.register("hr/attempts", views.HRAttemptViewSet, basename="hr-attempt")
router.register("attempts", views.AttemptViewSet, basename="attempt")

urlpatterns = [
    path("languages/", views.LanguagesView.as_view()),
    path("runner/", views.RunnerStatusView.as_view()),
    *router.urls,
]

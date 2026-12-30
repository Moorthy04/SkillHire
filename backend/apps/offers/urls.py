from rest_framework.routers import DefaultRouter

from . import views

router = DefaultRouter()
router.register("hr/offer-templates", views.OfferTemplateViewSet, basename="offer-template")
router.register("hr/offers", views.HROfferViewSet, basename="hr-offer")
router.register("offers", views.CandidateOfferViewSet, basename="offer")

urlpatterns = router.urls

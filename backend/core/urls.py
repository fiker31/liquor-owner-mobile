from django.urls import path

from .views import HealthCheckView, LoginView

urlpatterns = [
    path("health/", HealthCheckView.as_view(), name="health-check"),
    path("auth/login/", LoginView.as_view(), name="auth-login"),
]

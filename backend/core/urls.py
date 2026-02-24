from django.urls import path

from .views import (
    HealthCheckView,
    InventoryAdjustmentCreateView,
    LoginView,
    ProductDetailView,
    ProductListCreateView,
)

urlpatterns = [
    path("health/", HealthCheckView.as_view(), name="health-check"),
    path("auth/login/", LoginView.as_view(), name="auth-login"),
    path("products/", ProductListCreateView.as_view(), name="product-list-create"),
    path("products/<int:pk>/", ProductDetailView.as_view(), name="product-detail"),
    path(
        "inventory/adjustments/",
        InventoryAdjustmentCreateView.as_view(),
        name="inventory-adjustment-create",
    ),
]

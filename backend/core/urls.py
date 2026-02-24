from django.urls import path

from .views import (
    DashboardSummaryView,
    HealthCheckView,
    InventoryAdjustmentCreateView,
    LoginView,
    ProductDetailView,
    ProductListCreateView,
    ReportsSummaryView,
    SaleDetailView,
    SaleListCreateView,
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
    path("sales/", SaleListCreateView.as_view(), name="sale-list-create"),
    path("sales/<int:pk>/", SaleDetailView.as_view(), name="sale-detail"),
    path("dashboard/summary/", DashboardSummaryView.as_view(), name="dashboard-summary"),
    path("reports/summary/", ReportsSummaryView.as_view(), name="reports-summary"),
]

from django.contrib import admin

from .models import (
    AuditEntry,
    Category,
    DailyExpense,
    Payment,
    Product,
    Sale,
    SaleItem,
    StockMovement,
)


@admin.register(Category)
class CategoryAdmin(admin.ModelAdmin):
    list_display = ("id", "name")
    search_fields = ("name",)
    ordering = ("name",)


@admin.register(Product)
class ProductAdmin(admin.ModelAdmin):
    list_display = (
        "id",
        "name",
        "sku",
        "barcode",
        "category",
        "selling_price",
        "is_active",
        "is_age_restricted",
    )
    search_fields = ("name", "sku", "barcode")
    list_filter = ("category", "is_active", "is_age_restricted")
    ordering = ("name",)


@admin.register(StockMovement)
class StockMovementAdmin(admin.ModelAdmin):
    list_display = ("id", "product", "movement_type", "quantity", "created_at")
    search_fields = ("product__name", "product__sku", "note")
    list_filter = ("movement_type", "created_at")
    ordering = ("-created_at",)


@admin.register(Sale)
class SaleAdmin(admin.ModelAdmin):
    list_display = ("id", "created_at", "total_amount")
    search_fields = ("id", "note")
    list_filter = ("created_at",)
    ordering = ("-created_at",)


@admin.register(SaleItem)
class SaleItemAdmin(admin.ModelAdmin):
    list_display = ("id", "sale", "product", "quantity", "unit_price", "line_total")
    search_fields = ("sale__id", "product__name", "product__sku")
    list_filter = ("sale__created_at",)
    ordering = ("id",)


@admin.register(Payment)
class PaymentAdmin(admin.ModelAdmin):
    list_display = ("id", "sale", "method", "amount", "reference", "created_at")
    search_fields = ("sale__id", "reference")
    list_filter = ("method", "created_at")
    ordering = ("-created_at",)


@admin.register(DailyExpense)
class DailyExpenseAdmin(admin.ModelAdmin):
    list_display = ("id", "title", "amount", "expense_date")
    search_fields = ("title", "note")
    list_filter = ("expense_date",)
    ordering = ("-expense_date", "-id")


@admin.register(AuditEntry)
class AuditEntryAdmin(admin.ModelAdmin):
    list_display = ("id", "action", "entity_type", "entity_id", "created_at")
    search_fields = ("action", "entity_type", "description")
    list_filter = ("action", "entity_type", "created_at")
    ordering = ("-created_at",)

from decimal import Decimal
from datetime import timedelta
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.test import TestCase
from django.utils import timezone
from rest_framework import status
from rest_framework.authtoken.models import Token
from rest_framework.test import APIClient

from .models import AuditEntry, Category, DailyExpense, Payment, Product, Sale, SaleItem, StockMovement
from .services import (
    create_sale_with_items_and_payment,
    create_stock_movement,
    get_product_stock,
)


class ServiceLayerTests(TestCase):
    def setUp(self):
        self.category = Category.objects.create(name="Whiskey")
        self.product = Product.objects.create(
            name="Test Bottle",
            sku="SKU-001",
            barcode="1234567890123",
            category=self.category,
            cost_price=Decimal("10.00"),
            selling_price=Decimal("15.00"),
        )

    def test_get_product_stock_computes_from_mixed_movements(self):
        StockMovement.objects.create(
            product=self.product,
            movement_type=StockMovement.MovementType.PURCHASE_IN,
            quantity=10,
        )
        StockMovement.objects.create(
            product=self.product,
            movement_type=StockMovement.MovementType.RETURN_IN,
            quantity=2,
        )
        StockMovement.objects.create(
            product=self.product,
            movement_type=StockMovement.MovementType.ADJUSTMENT_PLUS,
            quantity=1,
        )
        StockMovement.objects.create(
            product=self.product,
            movement_type=StockMovement.MovementType.SALE_OUT,
            quantity=3,
        )
        StockMovement.objects.create(
            product=self.product,
            movement_type=StockMovement.MovementType.ADJUSTMENT_MINUS,
            quantity=2,
        )
        StockMovement.objects.create(
            product=self.product,
            movement_type=StockMovement.MovementType.WASTAGE,
            quantity=1,
        )

        self.assertEqual(get_product_stock(self.product), 7)

    def test_create_stock_movement_rejects_zero_quantity(self):
        with self.assertRaisesMessage(ValueError, "Quantity must be greater than 0."):
            create_stock_movement(
                product=self.product,
                movement_type=StockMovement.MovementType.PURCHASE_IN,
                quantity=0,
            )

    def test_create_stock_movement_rejects_negative_quantity(self):
        with self.assertRaisesMessage(ValueError, "Quantity must be greater than 0."):
            create_stock_movement(
                product=self.product,
                movement_type=StockMovement.MovementType.PURCHASE_IN,
                quantity=-5,
            )

    def test_create_sale_with_items_and_payment_succeeds_and_deducts_stock(self):
        create_stock_movement(
            product=self.product,
            movement_type=StockMovement.MovementType.PURCHASE_IN,
            quantity=10,
        )

        sale, payment = create_sale_with_items_and_payment(
            items=[{"product_id": self.product.id, "quantity": 2}],
            payment_method=Payment.Method.CASH,
            payment_amount=Decimal("30.00"),
            note="Walk-in sale",
        )

        self.assertEqual(Sale.objects.count(), 1)
        self.assertEqual(SaleItem.objects.count(), 1)
        self.assertEqual(Payment.objects.count(), 1)
        self.assertEqual(sale.total_amount, Decimal("30.00"))
        self.assertEqual(payment.amount, Decimal("30.00"))
        self.assertEqual(get_product_stock(self.product), 8)

    def test_create_sale_with_items_and_payment_fails_on_insufficient_stock(self):
        create_stock_movement(
            product=self.product,
            movement_type=StockMovement.MovementType.PURCHASE_IN,
            quantity=1,
        )

        with self.assertRaisesMessage(ValueError, "Not enough stock"):
            create_sale_with_items_and_payment(
                items=[{"product_id": self.product.id, "quantity": 2}],
                payment_method=Payment.Method.CARD,
                payment_amount=Decimal("30.00"),
            )

        self.assertEqual(Sale.objects.count(), 0)
        self.assertEqual(SaleItem.objects.count(), 0)
        self.assertEqual(Payment.objects.count(), 0)

    def test_create_sale_with_items_and_payment_fails_on_invalid_quantity(self):
        create_stock_movement(
            product=self.product,
            movement_type=StockMovement.MovementType.PURCHASE_IN,
            quantity=10,
        )

        with self.assertRaisesMessage(ValueError, "Quantity must be greater than 0"):
            create_sale_with_items_and_payment(
                items=[{"product_id": self.product.id, "quantity": 0}],
                payment_method=Payment.Method.BANK,
                payment_amount=Decimal("0.01"),
            )

        self.assertEqual(Sale.objects.count(), 0)
        self.assertEqual(SaleItem.objects.count(), 0)
        self.assertEqual(Payment.objects.count(), 0)

    def test_create_sale_with_items_and_payment_rolls_back_on_failure(self):
        create_stock_movement(
            product=self.product,
            movement_type=StockMovement.MovementType.PURCHASE_IN,
            quantity=5,
        )

        initial_sale_count = Sale.objects.count()
        initial_item_count = SaleItem.objects.count()
        initial_payment_count = Payment.objects.count()
        initial_stock_movement_count = StockMovement.objects.count()

        with patch("core.services.create_stock_movement", side_effect=ValueError("forced failure")):
            with self.assertRaisesMessage(ValueError, "forced failure"):
                create_sale_with_items_and_payment(
                    items=[{"product_id": self.product.id, "quantity": 1}],
                    payment_method=Payment.Method.CASH,
                    payment_amount=Decimal("15.00"),
                )

        self.assertEqual(Sale.objects.count(), initial_sale_count)
        self.assertEqual(SaleItem.objects.count(), initial_item_count)
        self.assertEqual(Payment.objects.count(), initial_payment_count)
        self.assertEqual(StockMovement.objects.count(), initial_stock_movement_count)


class LoginAPITests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.user = get_user_model().objects.create_user(
            username="owner",
            password="ownerpass123",
        )

    def test_login_success_returns_token(self):
        response = self.client.post(
            "/api/auth/login/",
            {"username": "owner", "password": "ownerpass123"},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn("token", response.data)
        self.assertTrue(Token.objects.filter(user=self.user, key=response.data["token"]).exists())

    def test_login_failure_returns_clear_error_for_invalid_credentials(self):
        response = self.client.post(
            "/api/auth/login/",
            {"username": "owner", "password": "wrong-password"},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(response.data, {"detail": "Invalid username or password."})


class ProductAPITests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.user = get_user_model().objects.create_user(
            username="owner2",
            password="ownerpass123",
        )
        self.token = Token.objects.create(user=self.user)
        self.client.credentials(HTTP_AUTHORIZATION=f"Token {self.token.key}")

        self.category = Category.objects.create(name="Vodka")
        self.product = Product.objects.create(
            name="Classic Vodka",
            sku="VOD-001",
            barcode="100000000001",
            category=self.category,
            cost_price=Decimal("8.00"),
            selling_price=Decimal("12.00"),
            is_active=True,
            is_age_restricted=True,
        )

    def test_product_list_returns_items_with_computed_stock(self):
        create_stock_movement(
            product=self.product,
            movement_type=StockMovement.MovementType.PURCHASE_IN,
            quantity=10,
        )
        create_stock_movement(
            product=self.product,
            movement_type=StockMovement.MovementType.SALE_OUT,
            quantity=3,
        )

        response = self.client.get("/api/products/")

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data), 1)
        self.assertEqual(response.data[0]["id"], self.product.id)
        self.assertEqual(response.data[0]["computed_stock"], 7)

    def test_product_create_creates_new_product(self):
        response = self.client.post(
            "/api/products/",
            {
                "name": "New Vodka",
                "sku": "VOD-002",
                "barcode": "100000000002",
                "category": self.category.id,
                "cost_price": "9.50",
                "selling_price": "14.00",
                "is_active": True,
                "is_age_restricted": True,
            },
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(Product.objects.filter(sku="VOD-002").count(), 1)
        self.assertEqual(response.data["computed_stock"], 0)

    def test_product_update_patch_updates_fields(self):
        response = self.client.patch(
            f"/api/products/{self.product.id}/",
            {"name": "Classic Vodka 750ml", "selling_price": "13.50"},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.product.refresh_from_db()
        self.assertEqual(self.product.name, "Classic Vodka 750ml")
        self.assertEqual(self.product.selling_price, Decimal("13.50"))

    def test_product_list_search_filters_by_q(self):
        Product.objects.create(
            name="Rum Special",
            sku="RUM-001",
            barcode="100000000003",
            category=self.category,
            cost_price=Decimal("7.00"),
            selling_price=Decimal("11.00"),
        )

        response = self.client.get("/api/products/?q=vod")

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data), 1)
        self.assertEqual(response.data[0]["sku"], "VOD-001")


class InventoryAdjustmentAPITests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.user = get_user_model().objects.create_user(
            username="owner3",
            password="ownerpass123",
        )
        self.token = Token.objects.create(user=self.user)
        self.client.credentials(HTTP_AUTHORIZATION=f"Token {self.token.key}")

        self.category = Category.objects.create(name="Gin")
        self.product = Product.objects.create(
            name="House Gin",
            sku="GIN-001",
            barcode="200000000001",
            category=self.category,
            cost_price=Decimal("9.00"),
            selling_price=Decimal("16.00"),
        )

    def test_inventory_adjustment_create_success_returns_movement_and_computed_stock(self):
        response = self.client.post(
            "/api/inventory/adjustments/",
            {
                "product_id": self.product.id,
                "movement_type": "PURCHASE_IN",
                "quantity": 12,
                "note": "new stock delivery",
            },
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data["product_id"], self.product.id)
        self.assertEqual(response.data["movement_type"], "PURCHASE_IN")
        self.assertEqual(response.data["quantity"], 12)
        self.assertEqual(response.data["computed_stock"], 12)
        self.assertEqual(StockMovement.objects.count(), 1)

    def test_inventory_adjustment_create_fails_when_product_missing(self):
        response = self.client.post(
            "/api/inventory/adjustments/",
            {
                "product_id": 999999,
                "movement_type": "PURCHASE_IN",
                "quantity": 5,
            },
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(response.data["product_id"], ["Product not found."])
        self.assertEqual(StockMovement.objects.count(), 0)

    def test_inventory_adjustment_create_fails_when_quantity_invalid(self):
        response = self.client.post(
            "/api/inventory/adjustments/",
            {
                "product_id": self.product.id,
                "movement_type": "PURCHASE_IN",
                "quantity": 0,
            },
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(response.data["quantity"], ["Quantity must be greater than 0."])
        self.assertEqual(StockMovement.objects.count(), 0)


class SaleCheckoutAPITests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.user = get_user_model().objects.create_user(
            username="owner4",
            password="ownerpass123",
        )
        self.token = Token.objects.create(user=self.user)
        self.client.credentials(HTTP_AUTHORIZATION=f"Token {self.token.key}")

        self.category = Category.objects.create(name="Tequila")
        self.product_one = Product.objects.create(
            name="Silver Tequila",
            sku="TEQ-001",
            barcode="300000000001",
            category=self.category,
            cost_price=Decimal("11.00"),
            selling_price=Decimal("18.00"),
        )
        self.product_two = Product.objects.create(
            name="Gold Tequila",
            sku="TEQ-002",
            barcode="300000000002",
            category=self.category,
            cost_price=Decimal("12.00"),
            selling_price=Decimal("20.00"),
        )

    def test_sale_checkout_success_returns_sale_summary(self):
        create_stock_movement(
            product=self.product_one,
            movement_type=StockMovement.MovementType.PURCHASE_IN,
            quantity=10,
        )
        create_stock_movement(
            product=self.product_two,
            movement_type=StockMovement.MovementType.PURCHASE_IN,
            quantity=5,
        )

        response = self.client.post(
            "/api/sales/",
            {
                "items": [
                    {"product_id": self.product_one.id, "quantity": 2},
                    {"product_id": self.product_two.id, "quantity": 1},
                ],
                "payment_method": "cash",
                "payment_amount": "56.00",
                "note": "manual sale",
            },
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertIn("id", response.data)
        self.assertEqual(response.data["total_amount"], Decimal("56.00"))
        self.assertEqual(len(response.data["items"]), 2)
        self.assertEqual(response.data["payment"]["method"], "cash")
        self.assertEqual(response.data["payment"]["amount"], Decimal("56.00"))
        self.assertEqual(get_product_stock(self.product_one), 8)
        self.assertEqual(get_product_stock(self.product_two), 4)

    def test_sale_checkout_fails_on_insufficient_stock(self):
        create_stock_movement(
            product=self.product_one,
            movement_type=StockMovement.MovementType.PURCHASE_IN,
            quantity=1,
        )

        response = self.client.post(
            "/api/sales/",
            {
                "items": [{"product_id": self.product_one.id, "quantity": 2}],
                "payment_method": "cash",
                "payment_amount": "36.00",
            },
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("detail", response.data)
        self.assertIn("Not enough stock", str(response.data["detail"]))
        self.assertEqual(Sale.objects.count(), 0)
        self.assertEqual(SaleItem.objects.count(), 0)
        self.assertEqual(Payment.objects.count(), 0)


class SalesHistoryAPITests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.user = get_user_model().objects.create_user(
            username="owner5",
            password="ownerpass123",
        )
        self.token = Token.objects.create(user=self.user)
        self.client.credentials(HTTP_AUTHORIZATION=f"Token {self.token.key}")

        self.category = Category.objects.create(name="Brandy")
        self.product = Product.objects.create(
            name="House Brandy",
            sku="BRA-001",
            barcode="400000000001",
            category=self.category,
            cost_price=Decimal("8.50"),
            selling_price=Decimal("14.00"),
        )
        create_stock_movement(
            product=self.product,
            movement_type=StockMovement.MovementType.PURCHASE_IN,
            quantity=20,
        )

        self.sale_old, _ = create_sale_with_items_and_payment(
            items=[{"product_id": self.product.id, "quantity": 2}],
            payment_method=Payment.Method.CASH,
            payment_amount=Decimal("28.00"),
            note="older sale",
        )
        Sale.objects.filter(id=self.sale_old.id).update(
            created_at=timezone.now() - timedelta(days=5)
        )
        self.sale_old.refresh_from_db()

        self.sale_new, _ = create_sale_with_items_and_payment(
            items=[{"product_id": self.product.id, "quantity": 1}],
            payment_method=Payment.Method.CARD,
            payment_amount=Decimal("14.00"),
            note="newer sale",
        )

    def test_sales_list_returns_newest_first(self):
        response = self.client.get("/api/sales/")

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data), 2)
        self.assertEqual(response.data[0]["id"], self.sale_new.id)
        self.assertEqual(response.data[1]["id"], self.sale_old.id)

    def test_sale_detail_returns_items_and_payment_details(self):
        response = self.client.get(f"/api/sales/{self.sale_new.id}/")

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["id"], self.sale_new.id)
        self.assertEqual(response.data["total_amount"], "14.00")
        self.assertEqual(len(response.data["items"]), 1)
        self.assertEqual(response.data["items"][0]["product_id"], self.product.id)
        self.assertEqual(response.data["payment"]["method"], "card")
        self.assertEqual(response.data["payment"]["amount"], Decimal("14.00"))

    def test_sales_list_filters_by_date_and_payment_method(self):
        start_date = (timezone.now() - timedelta(days=1)).date().isoformat()
        response = self.client.get(f"/api/sales/?start_date={start_date}")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data), 1)
        self.assertEqual(response.data[0]["id"], self.sale_new.id)

        end_date = (timezone.now() - timedelta(days=3)).date().isoformat()
        response = self.client.get(f"/api/sales/?end_date={end_date}")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data), 1)
        self.assertEqual(response.data[0]["id"], self.sale_old.id)

        response = self.client.get("/api/sales/?payment_method=cash")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data), 1)
        self.assertEqual(response.data[0]["id"], self.sale_old.id)


class DashboardSummaryAPITests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.user = get_user_model().objects.create_user(
            username="owner6",
            password="ownerpass123",
        )
        self.token = Token.objects.create(user=self.user)
        self.client.credentials(HTTP_AUTHORIZATION=f"Token {self.token.key}")

        self.category = Category.objects.create(name="Liqueur")
        self.product_low = Product.objects.create(
            name="Low Stock Bottle",
            sku="LIQ-001",
            barcode="500000000001",
            category=self.category,
            cost_price=Decimal("5.00"),
            selling_price=Decimal("9.00"),
        )
        self.product_ok = Product.objects.create(
            name="Normal Stock Bottle",
            sku="LIQ-002",
            barcode="500000000002",
            category=self.category,
            cost_price=Decimal("6.00"),
            selling_price=Decimal("10.00"),
        )

        create_stock_movement(
            product=self.product_low,
            movement_type=StockMovement.MovementType.PURCHASE_IN,
            quantity=5,
            note="initial low stock",
        )
        create_stock_movement(
            product=self.product_ok,
            movement_type=StockMovement.MovementType.PURCHASE_IN,
            quantity=8,
            note="initial normal stock",
        )

        self.today_sale, _ = create_sale_with_items_and_payment(
            items=[{"product_id": self.product_ok.id, "quantity": 1}],
            payment_method=Payment.Method.CASH,
            payment_amount=Decimal("10.00"),
            note="today sale",
        )
        self.old_sale, _ = create_sale_with_items_and_payment(
            items=[{"product_id": self.product_ok.id, "quantity": 1}],
            payment_method=Payment.Method.CARD,
            payment_amount=Decimal("10.00"),
            note="old sale",
        )
        Sale.objects.filter(id=self.old_sale.id).update(
            created_at=timezone.now() - timedelta(days=1)
        )

    def test_dashboard_summary_returns_expected_shape_and_values(self):
        response = self.client.get("/api/dashboard/summary/")

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn("today_sales_total", response.data)
        self.assertIn("today_sales_count", response.data)
        self.assertIn("low_stock_count", response.data)
        self.assertIn("recent_sales", response.data)
        self.assertIn("recent_stock_movements", response.data)

        self.assertEqual(response.data["today_sales_total"], Decimal("10.00"))
        self.assertEqual(response.data["today_sales_count"], 1)
        self.assertEqual(response.data["low_stock_count"], 1)
        self.assertEqual(len(response.data["recent_sales"]), 2)
        self.assertGreaterEqual(len(response.data["recent_stock_movements"]), 1)


class ReportsSummaryAPITests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.user = get_user_model().objects.create_user(
            username="owner7",
            password="ownerpass123",
        )
        self.token = Token.objects.create(user=self.user)
        self.client.credentials(HTTP_AUTHORIZATION=f"Token {self.token.key}")

        self.category = Category.objects.create(name="Rum")
        self.product_a = Product.objects.create(
            name="Rum A",
            sku="RUM-A",
            barcode="600000000001",
            category=self.category,
            cost_price=Decimal("7.00"),
            selling_price=Decimal("12.00"),
        )
        self.product_b = Product.objects.create(
            name="Rum B",
            sku="RUM-B",
            barcode="600000000002",
            category=self.category,
            cost_price=Decimal("8.00"),
            selling_price=Decimal("15.00"),
        )

        create_stock_movement(
            product=self.product_a,
            movement_type=StockMovement.MovementType.PURCHASE_IN,
            quantity=20,
        )
        create_stock_movement(
            product=self.product_b,
            movement_type=StockMovement.MovementType.PURCHASE_IN,
            quantity=5,
        )

        self.in_range_sale, _ = create_sale_with_items_and_payment(
            items=[
                {"product_id": self.product_a.id, "quantity": 2},
                {"product_id": self.product_b.id, "quantity": 1},
            ],
            payment_method=Payment.Method.CASH,
            payment_amount=Decimal("39.00"),
            note="in range",
        )
        self.out_of_range_sale, _ = create_sale_with_items_and_payment(
            items=[{"product_id": self.product_a.id, "quantity": 1}],
            payment_method=Payment.Method.CARD,
            payment_amount=Decimal("12.00"),
            note="out of range",
        )
        Sale.objects.filter(id=self.out_of_range_sale.id).update(
            created_at=timezone.now() - timedelta(days=10)
        )

        today = timezone.localdate()
        DailyExpense.objects.create(
            title="Ice",
            amount=Decimal("5.00"),
            note="in range expense",
            expense_date=today,
        )
        DailyExpense.objects.create(
            title="Old Expense",
            amount=Decimal("50.00"),
            note="out of range expense",
            expense_date=today - timedelta(days=10),
        )

    def test_reports_summary_with_valid_date_filters(self):
        today = timezone.localdate().isoformat()
        response = self.client.get(f"/api/reports/summary/?start_date={today}&end_date={today}")

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["total_sales_amount"], Decimal("39.00"))
        self.assertEqual(response.data["sales_count"], 1)
        self.assertEqual(response.data["totals_by_payment_method"]["cash"], Decimal("39.00"))
        self.assertEqual(response.data["totals_by_payment_method"]["card"], 0)
        self.assertEqual(response.data["totals_by_payment_method"]["bank"], 0)
        self.assertGreaterEqual(len(response.data["top_products_by_quantity"]), 1)
        self.assertGreaterEqual(len(response.data["low_stock_products"]), 1)
        self.assertEqual(response.data["total_expenses"], Decimal("5.00"))

    def test_reports_summary_returns_error_for_invalid_dates(self):
        response = self.client.get("/api/reports/summary/?start_date=2026-99-99&end_date=2026-02-24")
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(response.data, {"detail": "Invalid start_date. Use YYYY-MM-DD."})

        response = self.client.get("/api/reports/summary/?start_date=2026-02-25&end_date=2026-02-24")
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(response.data, {"detail": "start_date cannot be after end_date."})


class DailyExpenseAPITests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.user = get_user_model().objects.create_user(
            username="owner8",
            password="ownerpass123",
        )
        self.token = Token.objects.create(user=self.user)
        self.client.credentials(HTTP_AUTHORIZATION=f"Token {self.token.key}")

        self.expense_old = DailyExpense.objects.create(
            title="Cleaning Supplies",
            amount=Decimal("25.00"),
            note="monthly restock",
            expense_date=timezone.localdate() - timedelta(days=7),
        )
        self.expense_new = DailyExpense.objects.create(
            title="Utility Bill",
            amount=Decimal("40.00"),
            note="electricity",
            expense_date=timezone.localdate(),
        )

    def test_expense_list_with_date_range_filter(self):
        start_date = (timezone.localdate() - timedelta(days=1)).isoformat()
        end_date = timezone.localdate().isoformat()

        response = self.client.get(f"/api/expenses/?start_date={start_date}&end_date={end_date}")

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data), 1)
        self.assertEqual(response.data[0]["id"], self.expense_new.id)

    def test_expense_create_success(self):
        response = self.client.post(
            "/api/expenses/",
            {
                "title": "Internet",
                "amount": "30.50",
                "note": "monthly payment",
                "expense_date": timezone.localdate().isoformat(),
            },
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data["title"], "Internet")
        self.assertEqual(DailyExpense.objects.filter(title="Internet").count(), 1)

    def test_expense_update_patch(self):
        response = self.client.patch(
            f"/api/expenses/{self.expense_old.id}/",
            {"title": "Cleaning Materials", "amount": "27.00"},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.expense_old.refresh_from_db()
        self.assertEqual(self.expense_old.title, "Cleaning Materials")
        self.assertEqual(self.expense_old.amount, Decimal("27.00"))

    def test_expense_delete(self):
        response = self.client.delete(f"/api/expenses/{self.expense_new.id}/")

        self.assertEqual(response.status_code, status.HTTP_204_NO_CONTENT)
        self.assertFalse(DailyExpense.objects.filter(id=self.expense_new.id).exists())


class ExportCSVAPITests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.user = get_user_model().objects.create_user(
            username="owner9",
            password="ownerpass123",
        )
        self.token = Token.objects.create(user=self.user)
        self.client.credentials(HTTP_AUTHORIZATION=f"Token {self.token.key}")

        self.category = Category.objects.create(name="Whiskey Export")
        self.product = Product.objects.create(
            name="Export Bottle",
            sku="EXP-001",
            barcode="777000000001",
            category=self.category,
            cost_price=Decimal("10.00"),
            selling_price=Decimal("15.00"),
        )
        create_stock_movement(
            product=self.product,
            movement_type=StockMovement.MovementType.PURCHASE_IN,
            quantity=20,
        )

        self.sale, _ = create_sale_with_items_and_payment(
            items=[{"product_id": self.product.id, "quantity": 2}],
            payment_method=Payment.Method.CASH,
            payment_amount=Decimal("30.00"),
            note="csv export sale",
        )

    def test_export_sales_csv_returns_csv_content(self):
        today = timezone.localdate().isoformat()
        response = self.client.get(
            f"/api/exports/sales.csv?start_date={today}&end_date={today}"
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertTrue(response["Content-Type"].startswith("text/csv"))
        content = response.content.decode("utf-8")
        self.assertIn("sale_id,sale_date,product_name", content)
        self.assertIn("Export Bottle", content)
        self.assertIn("EXP-001", content)
        self.assertIn("cash", content)

    def test_export_products_csv_returns_csv_content(self):
        response = self.client.get("/api/exports/products.csv")

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertTrue(response["Content-Type"].startswith("text/csv"))
        content = response.content.decode("utf-8")
        self.assertIn("name,sku,barcode,category,cost_price,selling_price,computed_stock,is_active", content)
        self.assertIn("Export Bottle,EXP-001,777000000001,Whiskey Export,10.00,15.00,18,True", content)

    def test_export_sales_csv_validates_dates(self):
        response = self.client.get("/api/exports/sales.csv?start_date=2026-99-99&end_date=2026-02-24")
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(response.data, {"detail": "Invalid start_date. Use YYYY-MM-DD."})


class AuditLogAPITests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.user = get_user_model().objects.create_user(
            username="owner10",
            password="ownerpass123",
        )
        self.token = Token.objects.create(user=self.user)
        self.client.credentials(HTTP_AUTHORIZATION=f"Token {self.token.key}")

        self.log_old = AuditEntry.objects.create(
            action="SALE_CREATED",
            entity_type="Sale",
            entity_id=1,
            description="Created sale #1",
        )
        self.log_new = AuditEntry.objects.create(
            action="PRODUCT_UPDATED",
            entity_type="Product",
            entity_id=2,
            description="Updated product #2",
        )
        AuditEntry.objects.filter(id=self.log_old.id).update(
            created_at=timezone.now() - timedelta(days=5)
        )

    def test_audit_logs_list_with_pagination_and_filters(self):
        response = self.client.get("/api/audit-logs/?page=1&limit=1")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["count"], 2)
        self.assertEqual(response.data["page"], 1)
        self.assertEqual(response.data["limit"], 1)
        self.assertEqual(len(response.data["results"]), 1)

        response = self.client.get("/api/audit-logs/?action=PRODUCT_UPDATED")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["count"], 1)
        self.assertEqual(response.data["results"][0]["action"], "PRODUCT_UPDATED")

        response = self.client.get("/api/audit-logs/?entity_type=Sale")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["count"], 1)
        self.assertEqual(response.data["results"][0]["entity_type"], "Sale")

    def test_audit_logs_list_validates_date_filters(self):
        response = self.client.get("/api/audit-logs/?start_date=2026-99-99")
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(response.data, {"detail": "Invalid start_date. Use YYYY-MM-DD."})

import csv
from django.contrib.auth import authenticate
from django.db.models import Q, Sum
from django.http import HttpResponse
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.utils.dateparse import parse_date
from rest_framework import status
from rest_framework.authtoken.models import Token
from rest_framework.generics import (
    CreateAPIView,
    ListCreateAPIView,
    RetrieveUpdateAPIView,
    RetrieveUpdateDestroyAPIView,
)
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import AuditEntry, DailyExpense, Payment, Product, Sale, SaleItem, StockMovement
from .serializers import (
    AuditEntrySerializer,
    DailyExpenseSerializer,
    InventoryAdjustmentSerializer,
    ProductSerializer,
    SaleDetailSerializer,
    SaleCheckoutSerializer,
    SaleListSerializer,
)
from .services import get_product_stock


class HealthCheckView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        return Response({"status": "ok"})


class LoginView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        username = request.data.get("username")
        password = request.data.get("password")

        if not username or not password:
            return Response(
                {"detail": "Username and password are required."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        user = authenticate(username=username, password=password)
        if not user:
            return Response(
                {"detail": "Invalid username or password."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        token, _ = Token.objects.get_or_create(user=user)
        return Response({"token": token.key}, status=status.HTTP_200_OK)


class ProductListCreateView(ListCreateAPIView):
    serializer_class = ProductSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        queryset = Product.objects.select_related("category").all()
        query = self.request.query_params.get("q")
        if query:
            queryset = queryset.filter(
                Q(name__icontains=query)
                | Q(sku__icontains=query)
                | Q(barcode__icontains=query)
            )
        return queryset


class ProductDetailView(RetrieveUpdateAPIView):
    serializer_class = ProductSerializer
    permission_classes = [IsAuthenticated]
    queryset = Product.objects.select_related("category").all()


class InventoryAdjustmentCreateView(CreateAPIView):
    serializer_class = InventoryAdjustmentSerializer
    permission_classes = [IsAuthenticated]


class SaleListCreateView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        queryset = Sale.objects.prefetch_related("payments").all().order_by("-created_at")

        start_date = request.query_params.get("start_date")
        if start_date:
            parsed_start = parse_date(start_date)
            if not parsed_start:
                return Response(
                    {"detail": "Invalid start_date. Use YYYY-MM-DD."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            queryset = queryset.filter(created_at__date__gte=parsed_start)

        end_date = request.query_params.get("end_date")
        if end_date:
            parsed_end = parse_date(end_date)
            if not parsed_end:
                return Response(
                    {"detail": "Invalid end_date. Use YYYY-MM-DD."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            queryset = queryset.filter(created_at__date__lte=parsed_end)

        payment_method = request.query_params.get("payment_method")
        if payment_method:
            if payment_method not in {"cash", "card", "bank"}:
                return Response(
                    {"detail": "Invalid payment_method. Use cash, card, or bank."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            queryset = queryset.filter(payments__method=payment_method).distinct()

        serializer = SaleListSerializer(queryset, many=True)
        return Response(serializer.data, status=status.HTTP_200_OK)

    def post(self, request):
        serializer = SaleCheckoutSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        sale_data = serializer.save()
        return Response(serializer.to_representation(sale_data), status=status.HTTP_201_CREATED)


class SaleDetailView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, pk):
        sale = get_object_or_404(Sale, pk=pk)
        serializer = SaleDetailSerializer(sale)
        return Response(serializer.data, status=status.HTTP_200_OK)


class DashboardSummaryView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        today = timezone.localdate()

        today_sales = Sale.objects.filter(created_at__date=today)
        today_sales_total = today_sales.aggregate(total=Sum("total_amount"))["total"] or 0
        today_sales_count = today_sales.count()

        low_stock_count = sum(
            1 for product in Product.objects.all() if get_product_stock(product) <= 5
        )

        recent_sales_qs = Sale.objects.prefetch_related("payments").order_by("-created_at")[:5]
        recent_sales = [
            {
                "id": sale.id,
                "created_at": sale.created_at,
                "total_amount": sale.total_amount,
                "payment_method": (
                    sale.payments.order_by("-created_at").first().method
                    if sale.payments.exists()
                    else None
                ),
            }
            for sale in recent_sales_qs
        ]

        recent_movements_qs = StockMovement.objects.select_related("product").order_by("-created_at")[:10]
        recent_stock_movements = [
            {
                "id": movement.id,
                "product_id": movement.product_id,
                "product_name": movement.product.name,
                "movement_type": movement.movement_type,
                "quantity": movement.quantity,
                "note": movement.note,
                "created_at": movement.created_at,
            }
            for movement in recent_movements_qs
        ]

        return Response(
            {
                "today_sales_total": today_sales_total,
                "today_sales_count": today_sales_count,
                "low_stock_count": low_stock_count,
                "recent_sales": recent_sales,
                "recent_stock_movements": recent_stock_movements,
            },
            status=status.HTTP_200_OK,
        )


class ReportsSummaryView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        start_date_raw = request.query_params.get("start_date")
        end_date_raw = request.query_params.get("end_date")

        if not start_date_raw or not end_date_raw:
            return Response(
                {"detail": "start_date and end_date are required (YYYY-MM-DD)."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            start_date = parse_date(start_date_raw)
        except ValueError:
            start_date = None
        if not start_date:
            return Response(
                {"detail": "Invalid start_date. Use YYYY-MM-DD."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            end_date = parse_date(end_date_raw)
        except ValueError:
            end_date = None
        if not end_date:
            return Response(
                {"detail": "Invalid end_date. Use YYYY-MM-DD."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if start_date > end_date:
            return Response(
                {"detail": "start_date cannot be after end_date."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        sales_in_range = Sale.objects.filter(created_at__date__gte=start_date, created_at__date__lte=end_date)
        total_sales_amount = sales_in_range.aggregate(total=Sum("total_amount"))["total"] or 0
        sales_count = sales_in_range.count()

        payment_rows = (
            Payment.objects.filter(sale__created_at__date__gte=start_date, sale__created_at__date__lte=end_date)
            .values("method")
            .annotate(total=Sum("amount"))
        )
        totals_by_payment_method = {"cash": 0, "card": 0, "bank": 0}
        for row in payment_rows:
            totals_by_payment_method[row["method"]] = row["total"]

        top_products_rows = (
            SaleItem.objects.filter(sale__created_at__date__gte=start_date, sale__created_at__date__lte=end_date)
            .values("product_id", "product__name", "product__sku")
            .annotate(total_quantity=Sum("quantity"))
            .order_by("-total_quantity")[:10]
        )
        top_products_by_quantity = [
            {
                "product_id": row["product_id"],
                "product_name": row["product__name"],
                "sku": row["product__sku"],
                "total_quantity": row["total_quantity"],
            }
            for row in top_products_rows
        ]

        low_stock_products = [
            {
                "product_id": product.id,
                "product_name": product.name,
                "sku": product.sku,
                "computed_stock": get_product_stock(product),
            }
            for product in Product.objects.all()
            if get_product_stock(product) <= 5
        ]

        total_expenses = (
            DailyExpense.objects.filter(expense_date__gte=start_date, expense_date__lte=end_date)
            .aggregate(total=Sum("amount"))
            .get("total")
            or 0
        )

        return Response(
            {
                "total_sales_amount": total_sales_amount,
                "sales_count": sales_count,
                "totals_by_payment_method": totals_by_payment_method,
                "top_products_by_quantity": top_products_by_quantity,
                "low_stock_products": low_stock_products,
                "total_expenses": total_expenses,
            },
            status=status.HTTP_200_OK,
        )


class DailyExpenseListCreateView(ListCreateAPIView):
    serializer_class = DailyExpenseSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        queryset = DailyExpense.objects.all()

        start_date = self.request.query_params.get("start_date")
        if start_date:
            parsed_start = parse_date(start_date)
            if not parsed_start:
                raise ValueError("Invalid start_date. Use YYYY-MM-DD.")
            queryset = queryset.filter(expense_date__gte=parsed_start)

        end_date = self.request.query_params.get("end_date")
        if end_date:
            parsed_end = parse_date(end_date)
            if not parsed_end:
                raise ValueError("Invalid end_date. Use YYYY-MM-DD.")
            queryset = queryset.filter(expense_date__lte=parsed_end)

        return queryset

    def list(self, request, *args, **kwargs):
        try:
            return super().list(request, *args, **kwargs)
        except ValueError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)


class DailyExpenseDetailView(RetrieveUpdateDestroyAPIView):
    serializer_class = DailyExpenseSerializer
    permission_classes = [IsAuthenticated]
    queryset = DailyExpense.objects.all()


class ExportSalesCSVView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        start_date_raw = request.query_params.get("start_date")
        end_date_raw = request.query_params.get("end_date")

        if not start_date_raw or not end_date_raw:
            return Response(
                {"detail": "start_date and end_date are required (YYYY-MM-DD)."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            start_date = parse_date(start_date_raw)
        except ValueError:
            start_date = None
        if not start_date:
            return Response(
                {"detail": "Invalid start_date. Use YYYY-MM-DD."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            end_date = parse_date(end_date_raw)
        except ValueError:
            end_date = None
        if not end_date:
            return Response(
                {"detail": "Invalid end_date. Use YYYY-MM-DD."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if start_date > end_date:
            return Response(
                {"detail": "start_date cannot be after end_date."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        queryset = (
            Sale.objects.filter(created_at__date__gte=start_date, created_at__date__lte=end_date)
            .prefetch_related("items__product", "payments")
            .order_by("-created_at")
        )

        response = HttpResponse(content_type="text/csv")
        response["Content-Disposition"] = (
            f'attachment; filename="sales_{start_date}_{end_date}.csv"'
        )
        writer = csv.writer(response)
        writer.writerow(
            [
                "sale_id",
                "sale_date",
                "product_name",
                "product_sku",
                "product_barcode",
                "quantity",
                "unit_price",
                "line_total",
                "payment_method",
                "payment_amount",
            ]
        )

        for sale in queryset:
            payment = sale.payments.order_by("-created_at").first()
            for item in sale.items.all():
                writer.writerow(
                    [
                        sale.id,
                        sale.created_at.isoformat(),
                        item.product.name,
                        item.product.sku,
                        item.product.barcode or "",
                        item.quantity,
                        item.unit_price,
                        item.line_total,
                        payment.method if payment else "",
                        payment.amount if payment else "",
                    ]
                )

        return response


class ExportProductsCSVView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        queryset = Product.objects.select_related("category").all().order_by("name")

        response = HttpResponse(content_type="text/csv")
        response["Content-Disposition"] = 'attachment; filename="products.csv"'
        writer = csv.writer(response)
        writer.writerow(
            [
                "name",
                "sku",
                "barcode",
                "category",
                "cost_price",
                "selling_price",
                "computed_stock",
                "is_active",
            ]
        )

        for product in queryset:
            writer.writerow(
                [
                    product.name,
                    product.sku,
                    product.barcode or "",
                    product.category.name if product.category else "",
                    product.cost_price,
                    product.selling_price,
                    get_product_stock(product),
                    product.is_active,
                ]
            )

        return response


class AuditLogListView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        queryset = AuditEntry.objects.all().order_by("-created_at")

        action = request.query_params.get("action")
        if action:
            queryset = queryset.filter(action__iexact=action)

        entity_type = request.query_params.get("entity_type")
        if entity_type:
            queryset = queryset.filter(entity_type__iexact=entity_type)

        start_date_raw = request.query_params.get("start_date")
        if start_date_raw:
            try:
                parsed_start = parse_date(start_date_raw)
            except ValueError:
                parsed_start = None
            if not parsed_start:
                return Response(
                    {"detail": "Invalid start_date. Use YYYY-MM-DD."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            queryset = queryset.filter(created_at__date__gte=parsed_start)

        end_date_raw = request.query_params.get("end_date")
        if end_date_raw:
            try:
                parsed_end = parse_date(end_date_raw)
            except ValueError:
                parsed_end = None
            if not parsed_end:
                return Response(
                    {"detail": "Invalid end_date. Use YYYY-MM-DD."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            queryset = queryset.filter(created_at__date__lte=parsed_end)

        page_raw = request.query_params.get("page", "1")
        limit_raw = request.query_params.get("limit", "20")
        try:
            page = int(page_raw)
            limit = int(limit_raw)
        except ValueError:
            return Response(
                {"detail": "page and limit must be integers."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if page <= 0 or limit <= 0:
            return Response(
                {"detail": "page and limit must be greater than 0."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if limit > 100:
            limit = 100

        total_count = queryset.count()
        start = (page - 1) * limit
        end = start + limit
        page_items = queryset[start:end]

        serializer = AuditEntrySerializer(page_items, many=True)
        return Response(
            {
                "count": total_count,
                "page": page,
                "limit": limit,
                "results": serializer.data,
            },
            status=status.HTTP_200_OK,
        )

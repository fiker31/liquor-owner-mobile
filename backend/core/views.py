from django.contrib.auth import authenticate
from django.db.models import Q
from django.shortcuts import get_object_or_404
from django.utils.dateparse import parse_date
from rest_framework import status
from rest_framework.authtoken.models import Token
from rest_framework.generics import CreateAPIView, ListCreateAPIView, RetrieveUpdateAPIView
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import Product, Sale
from .serializers import (
    InventoryAdjustmentSerializer,
    ProductSerializer,
    SaleDetailSerializer,
    SaleCheckoutSerializer,
    SaleListSerializer,
)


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

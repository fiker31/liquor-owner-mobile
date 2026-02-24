from rest_framework import serializers

from .models import AuditEntry, DailyExpense, Product, Sale, StockMovement
from .services import create_sale_with_items_and_payment, create_stock_movement, get_product_stock


class ProductSerializer(serializers.ModelSerializer):
    computed_stock = serializers.SerializerMethodField(read_only=True)

    class Meta:
        model = Product
        fields = [
            "id",
            "name",
            "sku",
            "barcode",
            "category",
            "cost_price",
            "selling_price",
            "is_active",
            "is_age_restricted",
            "computed_stock",
        ]

    def get_computed_stock(self, obj):
        return get_product_stock(obj)

    def validate_cost_price(self, value):
        if value < 0:
            raise serializers.ValidationError("cost_price must be 0 or greater.")
        return value

    def validate_selling_price(self, value):
        if value < 0:
            raise serializers.ValidationError("selling_price must be 0 or greater.")
        return value


class InventoryAdjustmentSerializer(serializers.ModelSerializer):
    product_id = serializers.IntegerField(write_only=True)
    computed_stock = serializers.SerializerMethodField(read_only=True)

    class Meta:
        model = StockMovement
        fields = [
            "id",
            "product_id",
            "movement_type",
            "quantity",
            "note",
            "created_at",
            "computed_stock",
        ]
        read_only_fields = ["id", "created_at", "computed_stock"]

    def validate_product_id(self, value):
        if not Product.objects.filter(id=value).exists():
            raise serializers.ValidationError("Product not found.")
        return value

    def validate_quantity(self, value):
        if value <= 0:
            raise serializers.ValidationError("Quantity must be greater than 0.")
        return value

    def create(self, validated_data):
        product_id = validated_data.pop("product_id")
        product = Product.objects.get(id=product_id)
        try:
            return create_stock_movement(
                product=product,
                movement_type=validated_data["movement_type"],
                quantity=validated_data["quantity"],
                note=validated_data.get("note", ""),
            )
        except ValueError as exc:
            raise serializers.ValidationError({"detail": str(exc)})

    def get_computed_stock(self, obj):
        return get_product_stock(obj.product)

    def to_representation(self, instance):
        data = super().to_representation(instance)
        data["product_id"] = instance.product_id
        return data


class SaleCheckoutItemInputSerializer(serializers.Serializer):
    product_id = serializers.IntegerField()
    quantity = serializers.IntegerField()


class SaleCheckoutSerializer(serializers.Serializer):
    items = SaleCheckoutItemInputSerializer(many=True)
    payment_method = serializers.ChoiceField(choices=["cash", "card", "bank"])
    payment_amount = serializers.DecimalField(max_digits=12, decimal_places=2)
    note = serializers.CharField(required=False, allow_blank=True, default="")

    def create(self, validated_data):
        try:
            sale, payment = create_sale_with_items_and_payment(
                items=validated_data["items"],
                payment_method=validated_data["payment_method"],
                payment_amount=validated_data["payment_amount"],
                note=validated_data.get("note", ""),
            )
        except ValueError as exc:
            raise serializers.ValidationError({"detail": str(exc)})
        return {"sale": sale, "payment": payment}

    def to_representation(self, instance):
        sale = instance["sale"]
        payment = instance["payment"]

        return {
            "id": sale.id,
            "created_at": sale.created_at,
            "total_amount": sale.total_amount,
            "note": sale.note,
            "items": [
                {
                    "product_id": item.product_id,
                    "product_name": item.product.name,
                    "quantity": item.quantity,
                    "unit_price": item.unit_price,
                    "line_total": item.line_total,
                }
                for item in sale.items.select_related("product").all()
            ],
            "payment": {
                "id": payment.id,
                "method": payment.method,
                "amount": payment.amount,
                "reference": payment.reference,
                "created_at": payment.created_at,
            },
        }


class SaleListSerializer(serializers.ModelSerializer):
    payment_method = serializers.SerializerMethodField()
    payment_amount = serializers.SerializerMethodField()

    class Meta:
        model = Sale
        fields = ["id", "created_at", "total_amount", "note", "payment_method", "payment_amount"]

    def get_payment_method(self, obj):
        payment = obj.payments.order_by("-created_at").first()
        return payment.method if payment else None

    def get_payment_amount(self, obj):
        payment = obj.payments.order_by("-created_at").first()
        return payment.amount if payment else None


class SaleDetailSerializer(serializers.ModelSerializer):
    items = serializers.SerializerMethodField()
    payment = serializers.SerializerMethodField()

    class Meta:
        model = Sale
        fields = ["id", "created_at", "total_amount", "note", "items", "payment"]

    def get_items(self, obj):
        return [
            {
                "product_id": item.product_id,
                "product_name": item.product.name,
                "quantity": item.quantity,
                "unit_price": item.unit_price,
                "line_total": item.line_total,
            }
            for item in obj.items.select_related("product").all()
        ]

    def get_payment(self, obj):
        payment = obj.payments.order_by("-created_at").first()
        if not payment:
            return None
        return {
            "id": payment.id,
            "method": payment.method,
            "amount": payment.amount,
            "reference": payment.reference,
            "created_at": payment.created_at,
        }


class DailyExpenseSerializer(serializers.ModelSerializer):
    class Meta:
        model = DailyExpense
        fields = ["id", "title", "amount", "note", "expense_date"]

    def validate_title(self, value):
        if not value.strip():
            raise serializers.ValidationError("Title is required.")
        return value

    def validate_amount(self, value):
        if value <= 0:
            raise serializers.ValidationError("Amount must be greater than 0.")
        return value


class AuditEntrySerializer(serializers.ModelSerializer):
    class Meta:
        model = AuditEntry
        fields = ["id", "action", "entity_type", "entity_id", "description", "created_at"]

from rest_framework import serializers

from .models import Product, StockMovement
from .services import create_stock_movement, get_product_stock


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

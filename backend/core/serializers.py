from rest_framework import serializers

from .models import Product
from .services import get_product_stock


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

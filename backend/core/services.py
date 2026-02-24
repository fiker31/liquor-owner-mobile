from decimal import Decimal

from django.db import transaction

from .models import Payment, Product, Sale, SaleItem, StockMovement


def get_product_stock(product):
    """Return current stock for a product based on StockMovement ledger rows."""
    positive_types = {
        StockMovement.MovementType.PURCHASE_IN,
        StockMovement.MovementType.ADJUSTMENT_PLUS,
        StockMovement.MovementType.RETURN_IN,
    }
    negative_types = {
        StockMovement.MovementType.SALE_OUT,
        StockMovement.MovementType.ADJUSTMENT_MINUS,
        StockMovement.MovementType.WASTAGE,
    }

    total_in = sum(
        movement.quantity
        for movement in product.stock_movements.filter(movement_type__in=positive_types)
    )
    total_out = sum(
        movement.quantity
        for movement in product.stock_movements.filter(movement_type__in=negative_types)
    )
    return total_in - total_out


def create_stock_movement(product, movement_type, quantity, note=""):
    """Validate and create a stock movement entry for a product."""
    if quantity <= 0:
        raise ValueError("Quantity must be greater than 0.")

    return StockMovement.objects.create(
        product=product,
        movement_type=movement_type,
        quantity=quantity,
        note=note,
    )


@transaction.atomic
def create_sale_with_items_and_payment(items, payment_method, payment_amount, note=""):
    """Create sale, sale items, stock movements, and payment in one transaction."""
    if not items:
        raise ValueError("Items are required to create a sale.")

    if payment_amount is None:
        raise ValueError("Payment amount is required.")
    if Decimal(str(payment_amount)) <= 0:
        raise ValueError("Payment amount must be greater than 0.")

    valid_payment_methods = {choice[0] for choice in Payment.Method.choices}
    if payment_method not in valid_payment_methods:
        raise ValueError("Invalid payment method. Use cash, card, or bank.")

    requested_by_product_id = {}
    for item in items:
        if "product_id" not in item:
            raise ValueError("Each item must include product_id.")
        if "quantity" not in item:
            raise ValueError("Each item must include quantity.")

        product_id = item["product_id"]
        quantity = item["quantity"]

        if quantity <= 0:
            raise ValueError(f"Quantity must be greater than 0 for product_id={product_id}.")

        requested_by_product_id[product_id] = (
            requested_by_product_id.get(product_id, 0) + quantity
        )

    products = Product.objects.in_bulk(requested_by_product_id.keys())
    missing_ids = [pid for pid in requested_by_product_id if pid not in products]
    if missing_ids:
        raise ValueError(f"Product not found for product_id(s): {missing_ids}.")

    for product_id, requested_qty in requested_by_product_id.items():
        product = products[product_id]
        current_stock = get_product_stock(product)
        if requested_qty > current_stock:
            raise ValueError(
                f"Not enough stock for {product.name}. "
                f"Requested: {requested_qty}, Available: {current_stock}."
            )

    sale_total = Decimal("0.00")
    line_items = []
    for item in items:
        product = products[item["product_id"]]
        quantity = item["quantity"]
        unit_price = product.selling_price
        line_total = unit_price * quantity
        sale_total += line_total
        line_items.append(
            {
                "product": product,
                "quantity": quantity,
                "unit_price": unit_price,
                "line_total": line_total,
            }
        )

    sale = Sale.objects.create(total_amount=sale_total, note=note)

    for line in line_items:
        SaleItem.objects.create(
            sale=sale,
            product=line["product"],
            quantity=line["quantity"],
            unit_price=line["unit_price"],
            line_total=line["line_total"],
        )
        create_stock_movement(
            product=line["product"],
            movement_type=StockMovement.MovementType.SALE_OUT,
            quantity=line["quantity"],
            note=f"Sale #{sale.id}",
        )

    payment = Payment.objects.create(
        sale=sale,
        method=payment_method,
        amount=Decimal(str(payment_amount)),
    )

    return sale, payment

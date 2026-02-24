import axios from 'axios';
import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { api } from '../services/api';

type Product = {
  id: number;
  name: string;
  sku: string;
  barcode: string | null;
  selling_price: string | number;
};

type CartItem = {
  product_id: number;
  name: string;
  unit_price: number;
  quantity: number;
};

const PAYMENT_METHODS = ['cash', 'card', 'bank'] as const;

function toMoney(value: number): string {
  return `$${value.toFixed(2)}`;
}

export default function NewSaleScreen() {
  const [searchText, setSearchText] = useState('');
  const [searchResults, setSearchResults] = useState<Product[]>([]);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [addQuantity, setAddQuantity] = useState('1');
  const [isSearching, setIsSearching] = useState(false);

  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [paymentMethod, setPaymentMethod] = useState<(typeof PAYMENT_METHODS)[number]>('cash');
  const [paymentAmount, setPaymentAmount] = useState('');
  const [note, setNote] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [errorMessage, setErrorMessage] = useState('');

  const grandTotal = useMemo(() => {
    return cartItems.reduce((sum, item) => sum + item.unit_price * item.quantity, 0);
  }, [cartItems]);

  async function handleSearchProducts() {
    setErrorMessage('');
    setIsSearching(true);
    try {
      const params = searchText.trim() ? { q: searchText.trim() } : undefined;
      const response = await api.get<Product[]>('/products/', { params });
      setSearchResults(response.data);
    } catch (error) {
      if (axios.isAxiosError(error)) {
        const detail = error.response?.data?.detail;
        setErrorMessage(typeof detail === 'string' ? detail : 'Could not search products.');
      } else {
        setErrorMessage('Could not search products.');
      }
    } finally {
      setIsSearching(false);
    }
  }

  function handleAddToCart() {
    setErrorMessage('');

    if (!selectedProduct) {
      setErrorMessage('Please select a product first.');
      return;
    }

    const parsedQuantity = Number(addQuantity);
    if (!Number.isInteger(parsedQuantity) || parsedQuantity <= 0) {
      setErrorMessage('Quantity must be a whole number greater than 0.');
      return;
    }

    const unitPrice = Number(selectedProduct.selling_price);
    setCartItems((prev) => {
      const existing = prev.find((item) => item.product_id === selectedProduct.id);
      if (existing) {
        return prev.map((item) =>
          item.product_id === selectedProduct.id
            ? { ...item, quantity: item.quantity + parsedQuantity }
            : item
        );
      }

      return [
        ...prev,
        {
          product_id: selectedProduct.id,
          name: selectedProduct.name,
          unit_price: Number.isNaN(unitPrice) ? 0 : unitPrice,
          quantity: parsedQuantity,
        },
      ];
    });

    setAddQuantity('1');
    setSelectedProduct(null);
  }

  function updateCartItemQuantity(productId: number, nextQuantity: number) {
    if (!Number.isInteger(nextQuantity) || nextQuantity <= 0) {
      return;
    }
    setCartItems((prev) =>
      prev.map((item) =>
        item.product_id === productId ? { ...item, quantity: nextQuantity } : item
      )
    );
  }

  function removeCartItem(productId: number) {
    setCartItems((prev) => prev.filter((item) => item.product_id !== productId));
  }

  function clearCartWithConfirmation() {
    if (!cartItems.length) {
      return;
    }

    Alert.alert('Clear cart', 'Remove all items from cart?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Clear',
        style: 'destructive',
        onPress: () => setCartItems([]),
      },
    ]);
  }

  function getCheckoutError(error: unknown): string {
    if (!axios.isAxiosError(error)) {
      return 'Unexpected error while finalizing sale.';
    }

    const detail = error.response?.data?.detail;
    if (typeof detail === 'string') {
      return detail;
    }
    if (Array.isArray(detail) && detail.length > 0) {
      return String(detail[0]);
    }

    if (error.response?.data && typeof error.response.data === 'object') {
      const firstValue = Object.values(error.response.data)[0];
      if (Array.isArray(firstValue) && firstValue.length > 0) {
        return String(firstValue[0]);
      }
      if (typeof firstValue === 'string') {
        return firstValue;
      }
    }

    return 'Could not finalize sale. Please check your inputs.';
  }

  async function handleFinalizeSale() {
    setErrorMessage('');

    if (!cartItems.length) {
      setErrorMessage('Add at least one product to cart.');
      return;
    }

    const parsedAmount = Number(paymentAmount || grandTotal.toFixed(2));
    if (Number.isNaN(parsedAmount) || parsedAmount <= 0) {
      setErrorMessage('Payment amount must be greater than 0.');
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await api.post('/sales/', {
        items: cartItems.map((item) => ({
          product_id: item.product_id,
          quantity: item.quantity,
        })),
        payment_method: paymentMethod,
        payment_amount: parsedAmount.toFixed(2),
        note: note.trim(),
      });

      const saleId = response.data?.id;
      const totalAmount = response.data?.total_amount ?? parsedAmount.toFixed(2);

      setCartItems([]);
      setPaymentAmount('');
      setNote('');

      Alert.alert(
        'Sale completed',
        `Sale #${saleId ?? '-'} saved successfully.\nTotal: $${totalAmount}`
      );
    } catch (error) {
      setErrorMessage(getCheckoutError(error));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.title}>New Sale</Text>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Add Item</Text>
        <TextInput
          value={searchText}
          onChangeText={setSearchText}
          placeholder="Search name / SKU / barcode"
          style={styles.input}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
          onSubmitEditing={handleSearchProducts}
        />
        <Pressable onPress={handleSearchProducts} style={styles.secondaryButton}>
          {isSearching ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.secondaryButtonText}>Search Products</Text>
          )}
        </Pressable>

        {searchResults.length ? (
          <View style={styles.resultsBox}>
            {searchResults.slice(0, 8).map((product) => (
              <Pressable
                key={product.id}
                style={[
                  styles.resultItem,
                  selectedProduct?.id === product.id ? styles.resultItemSelected : null,
                ]}
                onPress={() => setSelectedProduct(product)}
              >
                <Text style={styles.resultPrimary}>{product.name}</Text>
                <Text style={styles.resultSecondary}>
                  {product.sku || product.barcode || 'No SKU/barcode'} -{' '}
                  {toMoney(Number(product.selling_price))}
                </Text>
              </Pressable>
            ))}
          </View>
        ) : null}

        <View style={styles.inlineRow}>
          <TextInput
            style={[styles.input, styles.quantityInput]}
            value={addQuantity}
            onChangeText={setAddQuantity}
            keyboardType="number-pad"
            placeholder="Qty"
          />
          <Pressable onPress={handleAddToCart} style={styles.primaryButton}>
            <Text style={styles.primaryButtonText}>Add To Cart</Text>
          </Pressable>
        </View>
      </View>

      <View style={styles.section}>
        <View style={styles.cartHeader}>
          <Text style={styles.sectionTitle}>Cart</Text>
          <Pressable onPress={clearCartWithConfirmation}>
            <Text style={styles.clearCartText}>Clear Cart</Text>
          </Pressable>
        </View>

        {cartItems.length ? (
          cartItems.map((item) => {
            const lineTotal = item.unit_price * item.quantity;
            return (
              <View key={item.product_id} style={styles.cartItem}>
                <View style={styles.cartTopRow}>
                  <Text style={styles.cartName}>{item.name}</Text>
                  <Pressable onPress={() => removeCartItem(item.product_id)}>
                    <Text style={styles.removeText}>Remove</Text>
                  </Pressable>
                </View>
                <View style={styles.cartBottomRow}>
                  <View style={styles.qtyControls}>
                    <Pressable
                      style={styles.qtyButton}
                      onPress={() => updateCartItemQuantity(item.product_id, item.quantity - 1)}
                    >
                      <Text style={styles.qtyButtonText}>-</Text>
                    </Pressable>
                    <Text style={styles.qtyValue}>Qty {item.quantity}</Text>
                    <Pressable
                      style={styles.qtyButton}
                      onPress={() => updateCartItemQuantity(item.product_id, item.quantity + 1)}
                    >
                      <Text style={styles.qtyButtonText}>+</Text>
                    </Pressable>
                  </View>
                  <Text style={styles.cartPrice}>
                    {toMoney(item.unit_price)} x {item.quantity} = {toMoney(lineTotal)}
                  </Text>
                </View>
              </View>
            );
          })
        ) : (
          <Text style={styles.emptyText}>No items in cart.</Text>
        )}

        <View style={styles.totalRow}>
          <Text style={styles.totalLabel}>Grand Total</Text>
          <Text style={styles.totalValue}>{toMoney(grandTotal)}</Text>
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Checkout</Text>

        <Text style={styles.fieldLabel}>Payment Method</Text>
        <View style={styles.paymentRow}>
          {PAYMENT_METHODS.map((method) => {
            const isActive = paymentMethod === method;
            return (
              <Pressable
                key={method}
                style={[styles.methodChip, isActive ? styles.methodChipActive : null]}
                onPress={() => setPaymentMethod(method)}
              >
                <Text style={[styles.methodChipText, isActive ? styles.methodChipTextActive : null]}>
                  {method.toUpperCase()}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <Text style={styles.fieldLabel}>Payment Amount</Text>
        <TextInput
          value={paymentAmount}
          onChangeText={setPaymentAmount}
          placeholder={`Default: ${grandTotal.toFixed(2)}`}
          keyboardType="decimal-pad"
          style={styles.input}
        />

        <Text style={styles.fieldLabel}>Note (optional)</Text>
        <TextInput
          value={note}
          onChangeText={setNote}
          placeholder="Manual sale note"
          style={[styles.input, styles.noteInput]}
          multiline
        />

        {errorMessage ? <Text style={styles.errorText}>{errorMessage}</Text> : null}

        <Pressable
          onPress={handleFinalizeSale}
          disabled={isSubmitting || !cartItems.length}
          style={[styles.checkoutButton, isSubmitting || !cartItems.length ? styles.disabled : null]}
        >
          {isSubmitting ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.checkoutButtonText}>Finalize Sale</Text>
          )}
        </Pressable>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f7f8fa',
  },
  content: {
    padding: 16,
    paddingBottom: 24,
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    marginBottom: 12,
  },
  section: {
    backgroundColor: '#fff',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#e6e6e6',
    padding: 12,
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '600',
    marginBottom: 10,
  },
  input: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: '#fff',
    marginBottom: 8,
  },
  secondaryButton: {
    backgroundColor: '#0f766e',
    borderRadius: 8,
    paddingVertical: 10,
    alignItems: 'center',
    marginBottom: 10,
  },
  secondaryButtonText: {
    color: '#fff',
    fontWeight: '600',
  },
  resultsBox: {
    borderWidth: 1,
    borderColor: '#eee',
    borderRadius: 8,
    marginBottom: 10,
    overflow: 'hidden',
  },
  resultItem: {
    padding: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f1f1',
    backgroundColor: '#fff',
  },
  resultItemSelected: {
    backgroundColor: '#e8f0ff',
  },
  resultPrimary: {
    fontWeight: '500',
    color: '#111827',
  },
  resultSecondary: {
    fontSize: 12,
    color: '#6b7280',
    marginTop: 2,
  },
  inlineRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  quantityInput: {
    flex: 0.35,
    marginBottom: 0,
  },
  primaryButton: {
    flex: 1,
    backgroundColor: '#1d4ed8',
    borderRadius: 8,
    paddingVertical: 12,
    alignItems: 'center',
  },
  primaryButtonText: {
    color: '#fff',
    fontWeight: '600',
  },
  cartHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  clearCartText: {
    color: '#b91c1c',
    fontWeight: '600',
  },
  cartItem: {
    borderWidth: 1,
    borderColor: '#eee',
    borderRadius: 8,
    padding: 10,
    marginBottom: 8,
  },
  cartTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  cartName: {
    fontSize: 15,
    fontWeight: '600',
    flex: 1,
    marginRight: 8,
  },
  removeText: {
    color: '#b91c1c',
    fontWeight: '500',
  },
  cartBottomRow: {
    marginTop: 8,
  },
  qtyControls: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  qtyButton: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: '#d1d5db',
    alignItems: 'center',
    justifyContent: 'center',
  },
  qtyButtonText: {
    fontSize: 18,
    fontWeight: '600',
  },
  qtyValue: {
    marginHorizontal: 10,
    minWidth: 54,
    textAlign: 'center',
    fontWeight: '500',
  },
  cartPrice: {
    color: '#374151',
    fontSize: 13,
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#eee',
    paddingTop: 10,
  },
  totalLabel: {
    fontWeight: '600',
    fontSize: 16,
  },
  totalValue: {
    fontWeight: '700',
    fontSize: 16,
  },
  fieldLabel: {
    fontWeight: '500',
    marginBottom: 6,
    color: '#111827',
  },
  paymentRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 10,
  },
  methodChip: {
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  methodChipActive: {
    backgroundColor: '#1d4ed8',
    borderColor: '#1d4ed8',
  },
  methodChipText: {
    color: '#374151',
    fontSize: 12,
    fontWeight: '600',
  },
  methodChipTextActive: {
    color: '#fff',
  },
  noteInput: {
    minHeight: 70,
    textAlignVertical: 'top',
  },
  errorText: {
    color: '#c62828',
    marginBottom: 8,
  },
  checkoutButton: {
    backgroundColor: '#111827',
    borderRadius: 8,
    paddingVertical: 12,
    alignItems: 'center',
  },
  checkoutButtonText: {
    color: '#fff',
    fontWeight: '700',
  },
  disabled: {
    opacity: 0.65,
  },
  emptyText: {
    color: '#666',
    paddingVertical: 6,
  },
});

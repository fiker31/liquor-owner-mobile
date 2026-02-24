import axios from 'axios';
import { useMemo, useRef, useState, useEffect } from 'react';
import { useRouter } from 'expo-router';
import {
  Alert,
  Animated,
  FlatList,
  KeyboardAvoidingView,
  LayoutAnimation,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  UIManager,
  View,
} from 'react-native';
import { TextInput as PaperTextInput } from 'react-native-paper';

import BarcodeScannerModal from '../components/BarcodeScannerModal';
import {
  AppButton,
  AppCard,
  AppInput,
  AppScreen,
  AppText,
  EmptyState,
} from '../components/ui';
import { api } from '../services/api';
import { tokens } from '../theme/tokens';
import { AppIcon } from '../ui/icons';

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

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

function toMoney(value: number): string {
  return `$${value.toFixed(2)}`;
}

function animateCartLayout() {
  LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
}

export default function NewSaleScreen() {
  const router = useRouter();
  const [searchText, setSearchText] = useState('');
  const [searchResults, setSearchResults] = useState<Product[]>([]);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [addQuantity, setAddQuantity] = useState('1');
  const [isSearching, setIsSearching] = useState(false);
  const [scannerVisible, setScannerVisible] = useState(false);
  const [scanMessage, setScanMessage] = useState('');
  const [scanNotFound, setScanNotFound] = useState(false);

  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [paymentMethod, setPaymentMethod] = useState<(typeof PAYMENT_METHODS)[number]>('cash');
  const [paymentAmount, setPaymentAmount] = useState('');
  const [note, setNote] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [errorMessage, setErrorMessage] = useState('');
  const totalAnim = useRef(new Animated.Value(1)).current;

  const grandTotal = useMemo(() => {
    return cartItems.reduce((sum, item) => sum + item.unit_price * item.quantity, 0);
  }, [cartItems]);

  useEffect(() => {
    totalAnim.setValue(0.96);
    Animated.spring(totalAnim, {
      toValue: 1,
      friction: 6,
      tension: 90,
      useNativeDriver: true,
    }).start();
  }, [grandTotal, totalAnim]);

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

  async function searchByScannedBarcode(barcode: string) {
    setErrorMessage('');
    setScanMessage(`Scanned barcode: ${barcode}`);
    setIsSearching(true);
    try {
      const response = await api.get<Product[]>('/products/', { params: { q: barcode } });
      setSearchResults(response.data);
      if (response.data.length === 0) {
        setErrorMessage(
          `No product found for barcode "${barcode}". You can search manually using name, SKU, or barcode.`
        );
        setSelectedProduct(null);
        setScanNotFound(true);
        return;
      }

      const exactMatch = response.data.find((product) => product.barcode === barcode);
      setSelectedProduct(exactMatch ?? response.data[0]);
      setErrorMessage('');
      setScanNotFound(false);
    } catch (error) {
      if (axios.isAxiosError(error)) {
        const detail = error.response?.data?.detail;
        setErrorMessage(
          typeof detail === 'string'
            ? detail
            : 'Could not search scanned barcode. You can search manually.'
        );
      } else {
        setErrorMessage('Could not search scanned barcode. You can search manually.');
      }
      setScanNotFound(true);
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
    animateCartLayout();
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
    setScanMessage('');
    setScanNotFound(false);
  }

  function updateCartItemQuantity(productId: number, nextQuantity: number) {
    if (!Number.isInteger(nextQuantity) || nextQuantity <= 0) {
      return;
    }
    animateCartLayout();
    setCartItems((prev) =>
      prev.map((item) =>
        item.product_id === productId ? { ...item, quantity: nextQuantity } : item
      )
    );
  }

  function updateCartItemQuantityFromText(productId: number, textValue: string) {
    const cleaned = textValue.replace(/[^0-9]/g, '');
    if (!cleaned) {
      return;
    }
    const parsed = Number(cleaned);
    if (!Number.isInteger(parsed) || parsed <= 0) {
      return;
    }
    updateCartItemQuantity(productId, parsed);
  }

  function removeCartItem(productId: number) {
    animateCartLayout();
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
        onPress: () => {
          animateCartLayout();
          setCartItems([]);
        },
      },
    ]);
  }

  function getCheckoutError(error: unknown): string {
    if (!axios.isAxiosError(error)) {
      return 'Unexpected error while finalizing sale.';
    }

    const detail = error.response?.data?.detail;
    if (typeof detail === 'string') {
      const normalized = detail.toLowerCase();
      if (normalized.includes('not enough stock') || normalized.includes('insufficient stock')) {
        return 'Insufficient stock for one or more items. Please reduce quantity and try again.';
      }
      if (normalized.includes('payment amount') && normalized.includes('greater than 0')) {
        return 'Payment amount must be greater than 0.';
      }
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

  async function submitSale() {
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
      const createdAt = response.data?.created_at ?? new Date().toISOString();
      const payment = response.data?.payment;
      const soldItems = Array.isArray(response.data?.items)
        ? response.data.items
        : cartItems.map((item) => ({
            product_id: item.product_id,
            product_name: item.name,
            quantity: item.quantity,
            unit_price: item.unit_price,
            line_total: item.unit_price * item.quantity,
          }));

      setCartItems([]);
      setPaymentAmount('');
      setNote('');

      router.push({
        pathname: '/sale-success',
        params: {
          saleId: saleId ? String(saleId) : '',
          createdAt: String(createdAt),
          paymentMethod: String(payment?.method ?? paymentMethod),
          paymentAmount: String(payment?.amount ?? parsedAmount.toFixed(2)),
          totalAmount: String(totalAmount),
          itemsJson: JSON.stringify(soldItems),
        },
      });
    } catch (error) {
      setErrorMessage(getCheckoutError(error));
    } finally {
      setIsSubmitting(false);
    }
  }

  function handleScannedBarcode(value: string) {
    setScannerVisible(false);
    setSearchText(value);
    void searchByScannedBarcode(value);
  }

  function handleFinalizeSale() {
    if (isSubmitting) {
      return;
    }

    Alert.alert('Finalize sale', `Confirm checkout for ${toMoney(grandTotal)}?`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Confirm', onPress: () => void submitSale() },
    ]);
  }

  return (
    <AppScreen padded={false}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.root}>
        <View style={styles.root}>
          <ScrollView
            contentContainerStyle={styles.content}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
          <View style={styles.headerRow}>
            <View>
              <AppText variant="title">New Sale</AppText>
              <AppText muted>Fast checkout for daily counter workflow</AppText>
            </View>
            <View style={styles.headerIcon}>
              <AppIcon name="newSale" size="lg" color={tokens.colors.primary} />
            </View>
          </View>

          <AppCard style={styles.sectionCard}>
            <View style={styles.sectionTitleRow}>
              <AppIcon name="search" size="sm" color={tokens.colors.primary} />
              <AppText variant="subtitle">Find And Add Product</AppText>
            </View>

            <View style={styles.searchRow}>
              <AppInput
                autoCapitalize="none"
                autoCorrect={false}
                left={<PaperTextInput.Icon icon="magnify" />}
                onChangeText={setSearchText}
                onSubmitEditing={handleSearchProducts}
                placeholder="Search name, SKU, barcode"
                returnKeyType="search"
                style={styles.searchInput}
                value={searchText}
              />
              <Pressable onPress={() => setScannerVisible(true)} style={styles.scanAction}>
                <AppIcon name="barcode" size="md" color={tokens.colors.primary} />
              </Pressable>
            </View>

            <View style={styles.productActionsRow}>
              <AppButton
                mode="contained"
                onPress={handleSearchProducts}
                loading={isSearching}
                disabled={isSearching}
                style={styles.searchButton}
              >
                Search
              </AppButton>
            </View>

            {searchResults.length ? (
              <FlatList
                data={searchResults.slice(0, 8)}
                keyExtractor={(item) => String(item.id)}
                renderItem={({ item }) => (
                  <Pressable
                    style={[
                      styles.resultItem,
                      selectedProduct?.id === item.id ? styles.resultItemSelected : null,
                    ]}
                    onPress={() => setSelectedProduct(item)}
                  >
                    <View style={styles.resultRow}>
                      <View style={{ flex: 1 }}>
                        <AppText>{item.name}</AppText>
                        <AppText muted style={styles.resultMeta}>
                          {item.sku || item.barcode || 'No SKU/barcode'}
                        </AppText>
                      </View>
                      <AppText style={styles.resultPrice}>
                        {toMoney(Number(item.selling_price) || 0)}
                      </AppText>
                    </View>
                  </Pressable>
                )}
                scrollEnabled={false}
                style={styles.resultsList}
              />
            ) : null}

            <View style={styles.addRow}>
              <AppInput
                keyboardType="number-pad"
                onChangeText={setAddQuantity}
                placeholder="Qty"
                value={addQuantity}
                style={styles.qtyField}
              />
              <AppButton mode="contained" onPress={handleAddToCart} style={styles.addButton}>
                Add To Cart
              </AppButton>
            </View>

            {scanMessage ? (
              <View style={styles.scanInfoRow}>
                <AppIcon name="barcode" size="sm" color={tokens.colors.textSecondary} />
                <AppText muted style={styles.scanInfoText}>
                  {scanMessage}
                </AppText>
              </View>
            ) : null}
            {scanNotFound ? (
              <AppButton
                mode="outlined"
                onPress={() => {
                  setSearchText('');
                  setSelectedProduct(null);
                  setScanMessage('Enter name, SKU, or barcode manually.');
                  setScanNotFound(false);
                }}
                style={styles.manualButton}
              >
                Search Manually
              </AppButton>
            ) : null}
          </AppCard>

          <AppCard style={styles.sectionCard}>
            <View style={styles.cartHeader}>
              <View style={styles.sectionTitleRow}>
                <AppIcon name="products" size="sm" color={tokens.colors.primary} />
                <AppText variant="subtitle">Cart</AppText>
              </View>
              <Pressable onPress={clearCartWithConfirmation}>
                <AppText style={styles.clearCartText}>Clear</AppText>
              </Pressable>
            </View>

            {cartItems.length ? (
              cartItems.map((item) => (
                <CartRow
                  key={item.product_id}
                  item={item}
                  onDecrease={() => updateCartItemQuantity(item.product_id, item.quantity - 1)}
                  onIncrease={() => updateCartItemQuantity(item.product_id, item.quantity + 1)}
                  onRemove={() => removeCartItem(item.product_id)}
                  onQtyInput={(text) => updateCartItemQuantityFromText(item.product_id, text)}
                />
              ))
            ) : (
              <EmptyState title="Cart is empty" message="Search and add items to begin checkout." />
            )}
          </AppCard>

          <AppCard style={styles.sectionCard}>
            <View style={styles.sectionTitleRow}>
              <AppIcon name="newSale" size="sm" color={tokens.colors.primary} />
              <AppText variant="subtitle">Checkout</AppText>
            </View>
            <View style={styles.paymentRow}>
              {PAYMENT_METHODS.map((method) => {
                const isActive = paymentMethod === method;
                return (
                  <Pressable
                    key={method}
                    style={[styles.methodChip, isActive ? styles.methodChipActive : null]}
                    onPress={() => setPaymentMethod(method)}
                  >
                    <AppText style={[styles.methodText, isActive ? styles.methodTextActive : null]}>
                      {method.toUpperCase()}
                    </AppText>
                  </Pressable>
                );
              })}
            </View>

            <AppInput
              keyboardType="decimal-pad"
              label="Payment Amount"
              onChangeText={setPaymentAmount}
              placeholder={`Default: ${grandTotal.toFixed(2)}`}
              value={paymentAmount}
            />
            <AppInput
              label="Note (optional)"
              multiline
              onChangeText={setNote}
              placeholder="Manual sale note"
              style={styles.noteInput}
              value={note}
            />
          </AppCard>

          {errorMessage ? (
            <View style={styles.errorBox}>
              <AppIcon name="warning" size="sm" color={tokens.colors.error} />
              <AppText style={styles.errorText}>{errorMessage}</AppText>
            </View>
          ) : null}
          </ScrollView>

          <View style={styles.stickyCheckout}>
            <Animated.View style={{ transform: [{ scale: totalAnim }] }}>
              <View style={styles.totalRow}>
                <AppText muted>Grand Total</AppText>
                <AppText variant="subtitle" style={styles.totalValue}>
                  {toMoney(grandTotal)}
                </AppText>
              </View>
            </Animated.View>
            <AppButton
              mode="contained"
              onPress={handleFinalizeSale}
              loading={isSubmitting}
              disabled={isSubmitting || !cartItems.length}
            >
              Finalize Sale
            </AppButton>
          </View>
        </View>
      </KeyboardAvoidingView>

      <BarcodeScannerModal
        visible={scannerVisible}
        title="Scan Product Barcode"
        onClose={() => setScannerVisible(false)}
        onScanned={handleScannedBarcode}
      />
    </AppScreen>
  );
}

function CartRow({
  item,
  onDecrease,
  onIncrease,
  onRemove,
  onQtyInput,
}: {
  item: CartItem;
  onDecrease: () => void;
  onIncrease: () => void;
  onRemove: () => void;
  onQtyInput: (text: string) => void;
}) {
  const lineTotal = item.unit_price * item.quantity;

  return (
    <View style={styles.cartRow}>
      <View style={styles.cartTop}>
        <AppText style={styles.cartName}>{item.name}</AppText>
        <Pressable onPress={onRemove} style={styles.removeButton}>
          <AppIcon name="delete" size="sm" color={tokens.colors.error} />
          <AppText style={styles.removeText}>Remove</AppText>
        </Pressable>
      </View>

      <View style={styles.cartBottom}>
        <View style={styles.qtyCluster}>
          <Pressable style={styles.qtyCircle} onPress={onDecrease}>
            <AppText style={styles.qtyCircleText}>-</AppText>
          </Pressable>
          <AppInput
            keyboardType="number-pad"
            onChangeText={onQtyInput}
            value={String(item.quantity)}
            style={styles.qtyInput}
          />
          <Pressable style={styles.qtyCircle} onPress={onIncrease}>
            <AppText style={styles.qtyCircleText}>+</AppText>
          </Pressable>
        </View>
        <View style={styles.lineTotalWrap}>
          <AppText muted style={styles.lineMeta}>
            {toMoney(item.unit_price)} x {item.quantity}
          </AppText>
          <AppText style={styles.lineTotal}>{toMoney(lineTotal)}</AppText>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  content: {
    padding: tokens.spacing.lg,
    paddingBottom: 140,
  },
  headerRow: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: tokens.spacing.md,
  },
  headerIcon: {
    alignItems: 'center',
    backgroundColor: tokens.colors.surface,
    borderColor: tokens.colors.border,
    borderRadius: tokens.radii.pill,
    borderWidth: 1,
    height: 46,
    justifyContent: 'center',
    width: 46,
    ...tokens.shadows.card,
  },
  sectionCard: {
    marginBottom: tokens.spacing.md,
  },
  sectionTitleRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: tokens.spacing.sm,
    marginBottom: tokens.spacing.md,
  },
  searchRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: tokens.spacing.sm,
  },
  searchInput: {
    flex: 1,
  },
  scanAction: {
    alignItems: 'center',
    backgroundColor: '#EAF1FF',
    borderColor: '#C9DAFF',
    borderRadius: tokens.radii.md,
    borderWidth: 1,
    height: 50,
    justifyContent: 'center',
    width: 50,
  },
  productActionsRow: {
    marginTop: tokens.spacing.sm,
    marginBottom: tokens.spacing.sm,
  },
  searchButton: {
    alignSelf: 'flex-start',
    minWidth: 120,
  },
  resultsList: {
    marginBottom: tokens.spacing.sm,
  },
  resultItem: {
    backgroundColor: tokens.colors.surfaceMuted,
    borderColor: '#E2E8F0',
    borderRadius: tokens.radii.md,
    borderWidth: 1,
    marginBottom: tokens.spacing.xs,
    padding: tokens.spacing.sm,
  },
  resultItemSelected: {
    backgroundColor: '#EAF1FF',
    borderColor: '#BFD2FF',
  },
  resultRow: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: tokens.spacing.sm,
  },
  resultMeta: {
    fontSize: tokens.typography.sizeSm,
    marginTop: 2,
  },
  resultPrice: {
    fontWeight: '700',
  },
  addRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: tokens.spacing.sm,
  },
  qtyField: {
    flex: 0.34,
  },
  addButton: {
    flex: 1,
  },
  scanInfoRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: tokens.spacing.sm,
    marginTop: tokens.spacing.sm,
  },
  scanInfoText: {
    flex: 1,
    fontSize: tokens.typography.sizeSm,
  },
  manualButton: {
    alignSelf: 'flex-start',
    marginTop: tokens.spacing.sm,
  },
  cartHeader: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: tokens.spacing.sm,
  },
  clearCartText: {
    color: tokens.colors.error,
    fontWeight: '600',
  },
  cartRow: {
    borderBottomColor: '#ECF1F8',
    borderBottomWidth: 1,
    paddingVertical: tokens.spacing.sm,
  },
  cartTop: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: tokens.spacing.sm,
  },
  cartName: {
    flex: 1,
    fontWeight: '600',
  },
  removeButton: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 4,
  },
  removeText: {
    color: tokens.colors.error,
    fontSize: tokens.typography.sizeSm,
    fontWeight: '600',
  },
  cartBottom: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: tokens.spacing.sm,
    gap: tokens.spacing.sm,
  },
  qtyCluster: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: tokens.spacing.xs,
  },
  qtyCircle: {
    alignItems: 'center',
    backgroundColor: tokens.colors.surfaceMuted,
    borderColor: tokens.colors.border,
    borderRadius: tokens.radii.pill,
    borderWidth: 1,
    height: 32,
    justifyContent: 'center',
    width: 32,
  },
  qtyCircleText: {
    fontSize: 18,
    fontWeight: '700',
  },
  qtyInput: {
    width: 62,
  },
  lineTotalWrap: {
    alignItems: 'flex-end',
  },
  lineMeta: {
    fontSize: tokens.typography.sizeSm,
  },
  lineTotal: {
    fontSize: tokens.typography.sizeLg,
    fontWeight: '700',
    marginTop: 1,
  },
  paymentRow: {
    flexDirection: 'row',
    gap: tokens.spacing.sm,
    marginBottom: tokens.spacing.sm,
  },
  methodChip: {
    borderColor: tokens.colors.border,
    borderRadius: tokens.radii.pill,
    borderWidth: 1,
    paddingHorizontal: tokens.spacing.md,
    paddingVertical: tokens.spacing.sm,
  },
  methodChipActive: {
    backgroundColor: tokens.colors.primary,
    borderColor: tokens.colors.primary,
  },
  methodText: {
    fontSize: tokens.typography.sizeSm,
    fontWeight: '700',
  },
  methodTextActive: {
    color: '#FFFFFF',
  },
  noteInput: {
    minHeight: 86,
  },
  errorBox: {
    alignItems: 'center',
    backgroundColor: '#FFF1F0',
    borderColor: '#F3C8C5',
    borderRadius: tokens.radii.md,
    borderWidth: 1,
    flexDirection: 'row',
    gap: tokens.spacing.sm,
    marginBottom: tokens.spacing.sm,
    padding: tokens.spacing.sm,
  },
  errorText: {
    color: tokens.colors.error,
    flex: 1,
    fontSize: tokens.typography.sizeSm,
  },
  stickyCheckout: {
    backgroundColor: tokens.colors.surface,
    borderTopColor: '#E6EDF7',
    borderTopWidth: 1,
    bottom: 0,
    left: 0,
    paddingHorizontal: tokens.spacing.lg,
    paddingBottom: tokens.spacing.lg,
    paddingTop: tokens.spacing.sm,
    position: 'absolute',
    right: 0,
  },
  totalRow: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: tokens.spacing.sm,
  },
  totalValue: {
    fontSize: 24,
  },
});

import axios from 'axios';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { TextInput as PaperTextInput } from 'react-native-paper';

import {
  AppButton,
  AppCard,
  AppInput,
  AppScreen,
  AppText,
  EmptyState,
  ErrorState,
  LoadingState,
} from '../components/ui';
import { api } from '../services/api';
import { tokens } from '../theme/tokens';
import { AppIcon } from '../ui/icons';

type Product = {
  id: number;
  name: string;
  sku: string;
  barcode: string | null;
};

type AdjustmentResponse = {
  id: number;
  product_id: number;
  movement_type: string;
  quantity: number;
  note: string;
  computed_stock: number;
};

const MOVEMENT_TYPES = [
  'PURCHASE_IN',
  'ADJUSTMENT_PLUS',
  'ADJUSTMENT_MINUS',
  'RETURN_IN',
  'WASTAGE',
] as const;

const MOVEMENT_META: Record<
  (typeof MOVEMENT_TYPES)[number],
  { label: string; description: string; tone: 'positive' | 'warning' }
> = {
  PURCHASE_IN: {
    label: 'Purchase In',
    description: 'New stock from supplier',
    tone: 'positive',
  },
  ADJUSTMENT_PLUS: {
    label: 'Adjustment +',
    description: 'Stock correction increase',
    tone: 'positive',
  },
  ADJUSTMENT_MINUS: {
    label: 'Adjustment -',
    description: 'Stock correction decrease',
    tone: 'warning',
  },
  RETURN_IN: {
    label: 'Return In',
    description: 'Customer return added back',
    tone: 'positive',
  },
  WASTAGE: {
    label: 'Wastage',
    description: 'Damaged/expired stock removed',
    tone: 'warning',
  },
};

export default function InventoryAdjustmentScreen() {
  const [products, setProducts] = useState<Product[]>([]);
  const [isLoadingProducts, setIsLoadingProducts] = useState(true);

  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [movementType, setMovementType] = useState<(typeof MOVEMENT_TYPES)[number]>('PURCHASE_IN');
  const [quantity, setQuantity] = useState('');
  const [note, setNote] = useState('');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [lastComputedStock, setLastComputedStock] = useState<number | null>(null);

  const [isProductModalVisible, setIsProductModalVisible] = useState(false);
  const [productSearch, setProductSearch] = useState('');
  const successAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    async function loadProducts() {
      setIsLoadingProducts(true);
      setErrorMessage('');
      try {
        const response = await api.get<Product[]>('/products/');
        setProducts(response.data);
      } catch (error) {
        if (axios.isAxiosError(error)) {
          const detail = error.response?.data?.detail;
          setErrorMessage(typeof detail === 'string' ? detail : 'Could not load products.');
        } else {
          setErrorMessage('Could not load products.');
        }
      } finally {
        setIsLoadingProducts(false);
      }
    }

    loadProducts();
  }, []);

  const filteredProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    if (!q) {
      return products;
    }

    return products.filter((product) => {
      return (
        product.name.toLowerCase().includes(q) ||
        product.sku.toLowerCase().includes(q) ||
        (product.barcode ?? '').toLowerCase().includes(q)
      );
    });
  }, [products, productSearch]);

  function validateForm(): string | null {
    if (!selectedProduct) {
      return 'Please select a product.';
    }

    if (!quantity.trim()) {
      return 'Quantity is required.';
    }

    const parsedQuantity = Number(quantity);
    if (!Number.isInteger(parsedQuantity) || parsedQuantity <= 0) {
      return 'Quantity must be a whole number greater than 0.';
    }

    return null;
  }

  async function handleSubmit() {
    setErrorMessage('');
    setSuccessMessage('');
    setLastComputedStock(null);

    const validationError = validateForm();
    if (validationError) {
      setErrorMessage(validationError);
      return;
    }

    if (!selectedProduct) {
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await api.post<AdjustmentResponse>('/inventory/adjustments/', {
        product_id: selectedProduct.id,
        movement_type: movementType,
        quantity: Number(quantity),
        note: note.trim(),
      });

      setSuccessMessage(
        `Adjustment saved for ${selectedProduct.name}. Stock is now ${response.data.computed_stock}.`
      );
      setLastComputedStock(response.data.computed_stock);
      setQuantity('');
      setNote('');

      successAnim.setValue(0);
      Animated.timing(successAnim, {
        toValue: 1,
        duration: 280,
        useNativeDriver: true,
      }).start();
    } catch (error) {
      if (axios.isAxiosError(error)) {
        const detail = error.response?.data?.detail;
        if (typeof detail === 'string') {
          setErrorMessage(detail);
        } else if (error.response?.data && typeof error.response.data === 'object') {
          const firstValue = Object.values(error.response.data)[0];
          if (Array.isArray(firstValue) && firstValue.length > 0) {
            setErrorMessage(String(firstValue[0]));
          } else {
            setErrorMessage('Could not save adjustment. Check your inputs.');
          }
        } else {
          setErrorMessage('Could not save adjustment. Check your inputs.');
        }
      } else {
        setErrorMessage('Unexpected error while saving adjustment.');
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  if (isLoadingProducts) {
    return (
      <AppScreen>
        <LoadingState message="Loading products..." />
      </AppScreen>
    );
  }

  if (errorMessage && !products.length) {
    return (
      <AppScreen>
        <ErrorState title="Could not load products" message={errorMessage} />
      </AppScreen>
    );
  }

  const isWarningMovement = MOVEMENT_META[movementType].tone === 'warning';

  return (
    <AppScreen scrollable>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        <View style={styles.headerRow}>
          <View>
            <AppText variant="title">Inventory Adjustment</AppText>
            <AppText muted>Record incoming or corrective stock changes</AppText>
          </View>
          <View style={styles.headerIconWrap}>
            <AppIcon name="inventory" size="lg" color={tokens.colors.primary} />
          </View>
        </View>

        <AppCard style={styles.sectionCard}>
          <View style={styles.sectionHeader}>
            <AppIcon name="products" size="sm" color={tokens.colors.primary} />
            <AppText variant="subtitle">Product</AppText>
          </View>
          <Pressable onPress={() => setIsProductModalVisible(true)} style={styles.selectorButton}>
            <View style={styles.selectorLeft}>
              <AppIcon name="search" size="sm" color={tokens.colors.textSecondary} />
              <View style={{ flex: 1 }}>
                <AppText numberOfLines={1}>
                  {selectedProduct
                    ? `${selectedProduct.name} (${selectedProduct.sku || selectedProduct.barcode || 'N/A'})`
                    : 'Select product'}
                </AppText>
                <AppText muted style={styles.selectorHint}>
                  Tap to choose from your catalog
                </AppText>
              </View>
            </View>
            <AppIcon name="search" size="sm" color={tokens.colors.primary} />
          </Pressable>
        </AppCard>

        <AppCard style={styles.sectionCard}>
          <View style={styles.sectionHeader}>
            <AppIcon
              name={isWarningMovement ? 'warning' : 'success'}
              size="sm"
              color={isWarningMovement ? tokens.colors.warning : tokens.colors.success}
            />
            <AppText variant="subtitle">Movement Type</AppText>
          </View>

          <View style={styles.movementGrid}>
            {MOVEMENT_TYPES.map((type) => {
              const isSelected = movementType === type;
              const isWarning = MOVEMENT_META[type].tone === 'warning';
              return (
                <Pressable
                  key={type}
                  onPress={() => setMovementType(type)}
                  style={[
                    styles.movementCard,
                    isSelected && styles.movementCardSelected,
                    isWarning && styles.movementCardWarning,
                    isSelected && isWarning && styles.movementCardWarningSelected,
                  ]}
                >
                  <AppText
                    style={[
                      styles.movementLabel,
                      isSelected && styles.movementLabelSelected,
                      isWarning && styles.movementLabelWarning,
                    ]}
                  >
                    {MOVEMENT_META[type].label}
                  </AppText>
                  <AppText muted style={styles.movementDescription}>
                    {MOVEMENT_META[type].description}
                  </AppText>
                </Pressable>
              );
            })}
          </View>

          {isWarningMovement ? (
            <View style={styles.warningHint}>
              <AppIcon name="warning" size="sm" color={tokens.colors.warning} />
              <AppText style={styles.warningHintText}>
                This movement reduces stock. Double-check quantity before saving.
              </AppText>
            </View>
          ) : null}
        </AppCard>

        <AppCard style={styles.sectionCard}>
          <View style={styles.sectionHeader}>
            <AppIcon name="edit" size="sm" color={tokens.colors.primary} />
            <AppText variant="subtitle">Adjustment Details</AppText>
          </View>
          <AppInput
            keyboardType="number-pad"
            label="Quantity"
            onChangeText={setQuantity}
            placeholder="Enter quantity"
            value={quantity}
          />
          <AppInput
            label="Note (optional)"
            multiline
            onChangeText={setNote}
            placeholder="Reason for this adjustment"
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

        {successMessage ? (
          <Animated.View
            style={[
              styles.successCardWrap,
              {
                opacity: successAnim,
                transform: [
                  {
                    translateY: successAnim.interpolate({
                      inputRange: [0, 1],
                      outputRange: [8, 0],
                    }),
                  },
                ],
              },
            ]}
          >
            <AppCard>
              <View style={styles.successHeader}>
                <AppIcon name="success" size="sm" color={tokens.colors.success} />
                <AppText variant="subtitle">Adjustment Saved</AppText>
              </View>
              <AppText>{successMessage}</AppText>
              {lastComputedStock !== null ? (
                <View style={styles.stockPill}>
                  <AppText style={styles.stockPillLabel}>Updated Stock</AppText>
                  <AppText style={styles.stockPillValue}>{lastComputedStock}</AppText>
                </View>
              ) : null}
            </AppCard>
          </Animated.View>
        ) : null}

        <AppButton
          disabled={isSubmitting || isLoadingProducts}
          loading={isSubmitting}
          mode="contained"
          onPress={handleSubmit}
          style={styles.submitButton}
        >
          Save Adjustment
        </AppButton>
        </ScrollView>
      </KeyboardAvoidingView>

      <Modal visible={isProductModalVisible} animationType="slide" transparent>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalTitleRow}>
              <AppText variant="subtitle">Select Product</AppText>
              <Pressable onPress={() => setIsProductModalVisible(false)}>
                <AppText style={{ color: tokens.colors.primary }}>Close</AppText>
              </Pressable>
            </View>

            <AppInput
              left={<PaperTextInput.Icon icon="magnify" />}
              onChangeText={setProductSearch}
              placeholder="Search by name / SKU / barcode"
              value={productSearch}
            />

            <FlatList
              data={filteredProducts}
              keyExtractor={(item) => String(item.id)}
              style={styles.modalList}
              renderItem={({ item }) => (
                <Pressable
                  style={styles.productOption}
                  onPress={() => {
                    setSelectedProduct(item);
                    setIsProductModalVisible(false);
                    setProductSearch('');
                  }}
                >
                  <AppText>{item.name}</AppText>
                  <AppText muted style={styles.productOptionMeta}>
                    {item.sku || item.barcode || 'No SKU / barcode'}
                  </AppText>
                </Pressable>
              )}
              ListEmptyComponent={<EmptyState title="No products found" message="Try another search." />}
            />
          </View>
        </View>
      </Modal>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  headerRow: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: tokens.spacing.md,
  },
  headerIconWrap: {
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
  sectionHeader: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: tokens.spacing.sm,
    marginBottom: tokens.spacing.md,
  },
  selectorButton: {
    alignItems: 'center',
    backgroundColor: tokens.colors.surfaceMuted,
    borderColor: tokens.colors.border,
    borderRadius: tokens.radii.md,
    borderWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: tokens.spacing.md,
    paddingVertical: tokens.spacing.sm,
  },
  selectorLeft: {
    alignItems: 'center',
    flex: 1,
    flexDirection: 'row',
    gap: tokens.spacing.sm,
    marginRight: tokens.spacing.sm,
  },
  selectorHint: {
    fontSize: tokens.typography.sizeSm,
    marginTop: 2,
  },
  movementGrid: {
    gap: tokens.spacing.sm,
  },
  movementCard: {
    backgroundColor: tokens.colors.surfaceMuted,
    borderColor: '#CBD5E1',
    borderRadius: tokens.radii.md,
    borderWidth: 1,
    padding: tokens.spacing.md,
  },
  movementCardSelected: {
    backgroundColor: '#EAF1FF',
    borderColor: '#9DB8F8',
  },
  movementCardWarning: {
    backgroundColor: '#FFF7EC',
    borderColor: '#E8C48B',
  },
  movementCardWarningSelected: {
    backgroundColor: '#FFEFD7',
    borderColor: '#DFA85E',
  },
  movementLabel: {
    fontWeight: '700',
  },
  movementLabelSelected: {
    color: tokens.colors.primaryDark,
  },
  movementLabelWarning: {
    color: tokens.colors.warning,
  },
  movementDescription: {
    fontSize: tokens.typography.sizeSm,
    marginTop: 2,
  },
  warningHint: {
    alignItems: 'center',
    backgroundColor: '#FFF3E3',
    borderColor: '#F1D5A2',
    borderRadius: tokens.radii.md,
    borderWidth: 1,
    flexDirection: 'row',
    gap: tokens.spacing.sm,
    marginTop: tokens.spacing.md,
    padding: tokens.spacing.sm,
  },
  warningHintText: {
    color: tokens.colors.warning,
    flex: 1,
    fontSize: tokens.typography.sizeSm,
  },
  noteInput: {
    minHeight: 92,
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
  successCardWrap: {
    marginBottom: tokens.spacing.sm,
  },
  successHeader: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: tokens.spacing.sm,
    marginBottom: tokens.spacing.sm,
  },
  stockPill: {
    alignItems: 'center',
    backgroundColor: '#EAF7EF',
    borderColor: '#B8E3C6',
    borderRadius: tokens.radii.pill,
    borderWidth: 1,
    flexDirection: 'row',
    gap: tokens.spacing.sm,
    marginTop: tokens.spacing.sm,
    paddingHorizontal: tokens.spacing.md,
    paddingVertical: tokens.spacing.xs,
    alignSelf: 'flex-start',
  },
  stockPillLabel: {
    color: tokens.colors.success,
    fontSize: tokens.typography.sizeSm,
    fontWeight: '600',
  },
  stockPillValue: {
    color: tokens.colors.success,
    fontWeight: '800',
  },
  submitButton: {
    marginBottom: tokens.spacing.xl,
    marginTop: tokens.spacing.sm,
  },
  modalBackdrop: {
    backgroundColor: 'rgba(0,0,0,0.35)',
    flex: 1,
    justifyContent: 'center',
    padding: tokens.spacing.lg,
  },
  modalCard: {
    backgroundColor: tokens.colors.surface,
    borderRadius: tokens.radii.lg,
    maxHeight: '80%',
    padding: tokens.spacing.md,
  },
  modalTitleRow: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: tokens.spacing.sm,
  },
  modalList: {
    marginTop: tokens.spacing.sm,
  },
  productOption: {
    borderBottomColor: '#ECF1F8',
    borderBottomWidth: 1,
    paddingVertical: tokens.spacing.sm,
  },
  productOptionMeta: {
    fontSize: tokens.typography.sizeSm,
    marginTop: 2,
  },
});

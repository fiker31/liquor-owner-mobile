import axios from 'axios';
import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Modal,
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

  const [isProductModalVisible, setIsProductModalVisible] = useState(false);
  const [productSearch, setProductSearch] = useState('');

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
        `Saved. Updated stock for ${selectedProduct.name}: ${response.data.computed_stock}`
      );
      setQuantity('');
      setNote('');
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

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.title}>Inventory Adjustment</Text>

      {isLoadingProducts ? (
        <View style={styles.loadingRow}>
          <ActivityIndicator />
          <Text style={styles.loadingText}>Loading products...</Text>
        </View>
      ) : null}

      <Text style={styles.label}>Product</Text>
      <Pressable
        onPress={() => setIsProductModalVisible(true)}
        style={styles.selectButton}
        disabled={isLoadingProducts}
      >
        <Text style={styles.selectButtonText}>
          {selectedProduct ? `${selectedProduct.name} (${selectedProduct.sku})` : 'Select product'}
        </Text>
      </Pressable>

      <Text style={styles.label}>Movement Type</Text>
      <View style={styles.chipsRow}>
        {MOVEMENT_TYPES.map((type) => {
          const isSelected = movementType === type;
          return (
            <Pressable
              key={type}
              onPress={() => setMovementType(type)}
              style={[styles.typeChip, isSelected ? styles.typeChipSelected : null]}
            >
              <Text style={[styles.typeChipText, isSelected ? styles.typeChipTextSelected : null]}>
                {type}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <Text style={styles.label}>Quantity</Text>
      <TextInput
        style={styles.input}
        value={quantity}
        onChangeText={setQuantity}
        placeholder="Enter quantity"
        keyboardType="number-pad"
      />

      <Text style={styles.label}>Note (optional)</Text>
      <TextInput
        style={[styles.input, styles.noteInput]}
        value={note}
        onChangeText={setNote}
        placeholder="Reason / note"
        multiline
      />

      {errorMessage ? <Text style={styles.errorText}>{errorMessage}</Text> : null}
      {successMessage ? <Text style={styles.successText}>{successMessage}</Text> : null}

      <Pressable
        onPress={handleSubmit}
        disabled={isSubmitting || isLoadingProducts}
        style={[styles.submitButton, isSubmitting ? styles.submitButtonDisabled : null]}
      >
        {isSubmitting ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={styles.submitButtonText}>Save Adjustment</Text>
        )}
      </Pressable>

      <Modal visible={isProductModalVisible} animationType="slide" transparent>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Select Product</Text>
            <TextInput
              style={styles.input}
              value={productSearch}
              onChangeText={setProductSearch}
              placeholder="Search by name / SKU / barcode"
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
                  <Text style={styles.productOptionTitle}>{item.name}</Text>
                  <Text style={styles.productOptionMeta}>
                    {item.sku || item.barcode || 'No SKU / barcode'}
                  </Text>
                </Pressable>
              )}
              ListEmptyComponent={<Text style={styles.emptyText}>No products found.</Text>}
            />

            <Pressable onPress={() => setIsProductModalVisible(false)} style={styles.closeButton}>
              <Text style={styles.closeButtonText}>Close</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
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
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  loadingText: {
    marginLeft: 8,
    color: '#666',
  },
  label: {
    marginTop: 8,
    marginBottom: 6,
    fontWeight: '500',
    color: '#111827',
  },
  selectButton: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  selectButtonText: {
    color: '#111827',
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  typeChip: {
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 7,
    backgroundColor: '#fff',
  },
  typeChipSelected: {
    backgroundColor: '#1d4ed8',
    borderColor: '#1d4ed8',
  },
  typeChipText: {
    fontSize: 12,
    color: '#374151',
  },
  typeChipTextSelected: {
    color: '#fff',
  },
  input: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  noteInput: {
    minHeight: 80,
    textAlignVertical: 'top',
  },
  errorText: {
    color: '#c62828',
    marginTop: 10,
  },
  successText: {
    color: '#0f766e',
    marginTop: 10,
  },
  submitButton: {
    marginTop: 14,
    backgroundColor: '#1d4ed8',
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  submitButtonDisabled: {
    opacity: 0.7,
  },
  submitButtonText: {
    color: '#fff',
    fontWeight: '600',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.3)',
    justifyContent: 'center',
    padding: 16,
  },
  modalCard: {
    backgroundColor: '#fff',
    borderRadius: 10,
    maxHeight: '80%',
    padding: 12,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '600',
    marginBottom: 10,
  },
  modalList: {
    marginTop: 8,
    marginBottom: 8,
  },
  productOption: {
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  productOptionTitle: {
    fontSize: 15,
    fontWeight: '500',
    color: '#111827',
  },
  productOptionMeta: {
    color: '#6b7280',
    fontSize: 13,
    marginTop: 2,
  },
  emptyText: {
    color: '#666',
    paddingVertical: 8,
    textAlign: 'center',
  },
  closeButton: {
    alignSelf: 'flex-end',
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  closeButtonText: {
    color: '#1d4ed8',
    fontWeight: '600',
  },
});

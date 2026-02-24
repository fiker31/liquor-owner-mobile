import axios from 'axios';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';

import { api } from '../services/api';

type ProductFormScreenProps = {
  mode: 'create' | 'edit';
  productId?: string;
};

type ProductDetail = {
  id: number;
  name: string;
  sku: string;
  barcode: string | null;
  category: number | null;
  cost_price: string | number;
  selling_price: string | number;
  is_active: boolean;
  is_age_restricted: boolean;
};

function asStringNumber(value: string | number): string {
  return typeof value === 'number' ? String(value) : value;
}

function parseMaybeNumber(value: string): number | null {
  if (!value.trim()) {
    return null;
  }
  const parsed = Number(value);
  if (Number.isNaN(parsed)) {
    return null;
  }
  return parsed;
}

function generateSku(name: string): string {
  const cleaned = name.trim().replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  const base = cleaned ? cleaned.toUpperCase().slice(0, 18) : 'PRODUCT';
  return `${base}-${Date.now().toString().slice(-6)}`;
}

export default function ProductFormScreen({ mode, productId }: ProductFormScreenProps) {
  const router = useRouter();
  const isEdit = mode === 'edit' && !!productId;

  const [name, setName] = useState('');
  const [sku, setSku] = useState('');
  const [barcode, setBarcode] = useState('');
  const [category, setCategory] = useState('');
  const [costPrice, setCostPrice] = useState('');
  const [sellingPrice, setSellingPrice] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [isAgeRestricted, setIsAgeRestricted] = useState(true);

  const [isInitialLoading, setIsInitialLoading] = useState(isEdit);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const loadProduct = useCallback(async () => {
    if (!isEdit || !productId) {
      setIsInitialLoading(false);
      return;
    }

    setIsInitialLoading(true);
    setErrorMessage('');
    try {
      const response = await api.get<ProductDetail>(`/products/${productId}/`);
      const product = response.data;
      setName(product.name ?? '');
      setSku(product.sku ?? '');
      setBarcode(product.barcode ?? '');
      setCategory(product.category ? String(product.category) : '');
      setCostPrice(asStringNumber(product.cost_price));
      setSellingPrice(asStringNumber(product.selling_price));
      setIsActive(Boolean(product.is_active));
      setIsAgeRestricted(Boolean(product.is_age_restricted));
    } catch (error) {
      if (axios.isAxiosError(error)) {
        const detail = error.response?.data?.detail;
        setErrorMessage(typeof detail === 'string' ? detail : 'Could not load product details.');
      } else {
        setErrorMessage('Could not load product details.');
      }
    } finally {
      setIsInitialLoading(false);
    }
  }, [isEdit, productId]);

  useEffect(() => {
    loadProduct();
  }, [loadProduct]);

  function validateForm(): string | null {
    if (!name.trim()) {
      return 'Name is required.';
    }
    if (!costPrice.trim()) {
      return 'Cost price is required.';
    }
    if (!sellingPrice.trim()) {
      return 'Selling price is required.';
    }

    const parsedCost = Number(costPrice);
    const parsedSelling = Number(sellingPrice);
    if (Number.isNaN(parsedCost) || parsedCost < 0) {
      return 'Cost price must be a valid number (0 or greater).';
    }
    if (Number.isNaN(parsedSelling) || parsedSelling < 0) {
      return 'Selling price must be a valid number (0 or greater).';
    }

    if (category.trim() && parseMaybeNumber(category) === null) {
      return 'Category must be a numeric ID if provided.';
    }
    return null;
  }

  function readErrorDetail(error: unknown): string {
    if (!axios.isAxiosError(error)) {
      return 'Unexpected error while saving product.';
    }

    const data = error.response?.data;
    if (!data) {
      return 'Could not reach server.';
    }

    if (typeof data.detail === 'string') {
      return data.detail;
    }

    if (typeof data === 'object') {
      const firstValue = Object.values(data)[0];
      if (Array.isArray(firstValue) && firstValue.length > 0) {
        return String(firstValue[0]);
      }
      if (typeof firstValue === 'string') {
        return firstValue;
      }
    }

    return 'Could not save product. Please check your inputs.';
  }

  async function handleSubmit() {
    setSuccessMessage('');
    setErrorMessage('');

    const validationError = validateForm();
    if (validationError) {
      setErrorMessage(validationError);
      return;
    }

    const categoryId = parseMaybeNumber(category);
    const payload: Record<string, unknown> = {
      name: name.trim(),
      sku: sku.trim() || generateSku(name),
      barcode: barcode.trim() || null,
      cost_price: Number(costPrice).toFixed(2),
      selling_price: Number(sellingPrice).toFixed(2),
      is_active: isActive,
      is_age_restricted: isAgeRestricted,
    };

    // Category setup might not be ready yet. Only send when provided.
    if (categoryId !== null) {
      payload.category = categoryId;
    }

    setIsSubmitting(true);
    try {
      if (isEdit && productId) {
        await api.patch(`/products/${productId}/`, payload);
        setSuccessMessage('Product updated successfully.');
      } else {
        await api.post('/products/', payload);
        setSuccessMessage('Product created successfully.');
      }

      setTimeout(() => {
        router.back();
      }, 500);
    } catch (error) {
      setErrorMessage(readErrorDetail(error));
    } finally {
      setIsSubmitting(false);
    }
  }

  if (isInitialLoading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" />
        <Text style={styles.loadingText}>Loading product...</Text>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.title}>{isEdit ? 'Edit Product' : 'Add Product'}</Text>
      <Text style={styles.subtitle}>
        {isEdit ? `Editing product #${productId}` : 'Create a new product'}
      </Text>

      <Text style={styles.label}>Name *</Text>
      <TextInput style={styles.input} value={name} onChangeText={setName} placeholder="Product name" />

      <Text style={styles.label}>SKU (optional)</Text>
      <TextInput
        style={styles.input}
        value={sku}
        onChangeText={setSku}
        placeholder="SKU (auto-generated if blank)"
        autoCapitalize="characters"
      />

      <Text style={styles.label}>Barcode (optional)</Text>
      <TextInput
        style={styles.input}
        value={barcode}
        onChangeText={setBarcode}
        placeholder="Barcode"
        autoCapitalize="none"
      />

      <Text style={styles.label}>Category ID (optional for now)</Text>
      <TextInput
        style={styles.input}
        value={category}
        onChangeText={setCategory}
        placeholder="Numeric category id"
        keyboardType="numeric"
      />

      <Text style={styles.label}>Cost Price *</Text>
      <TextInput
        style={styles.input}
        value={costPrice}
        onChangeText={setCostPrice}
        placeholder="0.00"
        keyboardType="decimal-pad"
      />

      <Text style={styles.label}>Selling Price *</Text>
      <TextInput
        style={styles.input}
        value={sellingPrice}
        onChangeText={setSellingPrice}
        placeholder="0.00"
        keyboardType="decimal-pad"
      />

      <View style={styles.switchRow}>
        <Text style={styles.switchLabel}>Active</Text>
        <Switch value={isActive} onValueChange={setIsActive} />
      </View>

      <View style={styles.switchRow}>
        <Text style={styles.switchLabel}>Age Restricted</Text>
        <Switch value={isAgeRestricted} onValueChange={setIsAgeRestricted} />
      </View>

      {errorMessage ? <Text style={styles.errorText}>{errorMessage}</Text> : null}
      {successMessage ? <Text style={styles.successText}>{successMessage}</Text> : null}

      <Pressable
        onPress={handleSubmit}
        disabled={isSubmitting}
        style={[styles.submitButton, isSubmitting ? styles.submitButtonDisabled : null]}
      >
        {isSubmitting ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={styles.submitButtonText}>{isEdit ? 'Save Changes' : 'Create Product'}</Text>
        )}
      </Pressable>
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
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#f7f8fa',
  },
  loadingText: {
    marginTop: 8,
    color: '#666',
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
  },
  subtitle: {
    marginTop: 6,
    marginBottom: 14,
    color: '#4b5563',
  },
  label: {
    marginBottom: 6,
    fontWeight: '500',
    color: '#1f2937',
  },
  input: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 12,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
    marginBottom: 6,
  },
  switchLabel: {
    fontSize: 15,
    color: '#111827',
  },
  errorText: {
    color: '#c62828',
    marginTop: 6,
    marginBottom: 6,
  },
  successText: {
    color: '#0f766e',
    marginTop: 6,
    marginBottom: 6,
  },
  submitButton: {
    marginTop: 12,
    backgroundColor: '#1d4ed8',
    borderRadius: 8,
    paddingVertical: 12,
    alignItems: 'center',
  },
  submitButtonDisabled: {
    opacity: 0.7,
  },
  submitButtonText: {
    color: '#fff',
    fontWeight: '600',
  },
});

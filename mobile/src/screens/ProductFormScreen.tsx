import axios from 'axios';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Switch } from 'react-native-paper';

import {
  AppButton,
  AppCard,
  AppInput,
  AppScreen,
  AppText,
  ErrorState,
  LoadingState,
} from '../components/ui';
import { api } from '../services/api';
import { tokens } from '../theme/tokens';
import { AppIcon } from '../ui/icons';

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

type FieldErrors = {
  name?: string;
  costPrice?: string;
  sellingPrice?: string;
  category?: string;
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
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  const screenTitle = useMemo(() => (isEdit ? 'Edit Product' : 'New Product'), [isEdit]);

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

  function validateForm(): { message: string | null; errors: FieldErrors } {
    const errors: FieldErrors = {};

    if (!name.trim()) {
      errors.name = 'Name is required.';
    }

    if (!costPrice.trim()) {
      errors.costPrice = 'Cost price is required.';
    } else {
      const parsedCost = Number(costPrice);
      if (Number.isNaN(parsedCost) || parsedCost < 0) {
        errors.costPrice = 'Cost price must be a valid number (0 or greater).';
      }
    }

    if (!sellingPrice.trim()) {
      errors.sellingPrice = 'Selling price is required.';
    } else {
      const parsedSelling = Number(sellingPrice);
      if (Number.isNaN(parsedSelling) || parsedSelling < 0) {
        errors.sellingPrice = 'Selling price must be a valid number (0 or greater).';
      }
    }

    if (category.trim() && parseMaybeNumber(category) === null) {
      errors.category = 'Category must be a numeric ID if provided.';
    }

    const firstError = Object.values(errors)[0] ?? null;
    return { message: firstError, errors };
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
    setFieldErrors({});

    const validation = validateForm();
    if (validation.message) {
      setFieldErrors(validation.errors);
      setErrorMessage(validation.message);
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
      }, 550);
    } catch (error) {
      setErrorMessage(readErrorDetail(error));
    } finally {
      setIsSubmitting(false);
    }
  }

  if (isInitialLoading) {
    return (
      <AppScreen>
        <LoadingState message="Loading product details..." />
      </AppScreen>
    );
  }

  if (errorMessage && isEdit && !name && !costPrice && !sellingPrice) {
    return (
      <AppScreen>
        <ErrorState
          title="Could not load product"
          message={errorMessage}
          onRetry={() => {
            if (router.canGoBack()) {
              router.back();
              return;
            }
            router.replace({ pathname: '/', params: { tab: 'Products' } });
          }}
          retryLabel="Back To Products"
        />
      </AppScreen>
    );
  }

  return (
    <AppScreen scrollable>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.headerRow}>
          <View>
            <AppText variant="title">{screenTitle}</AppText>
            <AppText muted>
              {isEdit ? `Editing product #${productId}` : 'Create a new product item'}
            </AppText>
          </View>
          <View style={styles.headerIconWrap}>
            <AppIcon name={isEdit ? 'edit' : 'add'} size="lg" color={tokens.colors.primary} />
          </View>
        </View>

        <AppCard style={styles.sectionCard}>
          <View style={styles.sectionHeader}>
            <AppIcon name="products" size="sm" color={tokens.colors.primary} />
            <AppText variant="subtitle">Identity</AppText>
          </View>

          <AppInput
            label="Name *"
            onChangeText={setName}
            placeholder="Product name"
            value={name}
            error={Boolean(fieldErrors.name)}
          />
          {fieldErrors.name ? <AppText style={styles.fieldError}>{fieldErrors.name}</AppText> : null}

          <AppInput
            autoCapitalize="characters"
            label="SKU (optional)"
            onChangeText={setSku}
            placeholder="Auto-generated if blank"
            value={sku}
          />

          <AppInput
            autoCapitalize="none"
            label="Barcode (optional)"
            onChangeText={setBarcode}
            placeholder="Barcode"
            value={barcode}
          />

          <AppInput
            keyboardType="numeric"
            label="Category ID (optional)"
            onChangeText={setCategory}
            placeholder="Numeric category id"
            value={category}
            error={Boolean(fieldErrors.category)}
          />
          {fieldErrors.category ? <AppText style={styles.fieldError}>{fieldErrors.category}</AppText> : null}
        </AppCard>

        <AppCard style={styles.sectionCard}>
          <View style={styles.sectionHeader}>
            <AppIcon name="reports" size="sm" color={tokens.colors.primary} />
            <AppText variant="subtitle">Pricing</AppText>
          </View>

          <AppInput
            keyboardType="decimal-pad"
            label="Cost Price *"
            onChangeText={setCostPrice}
            placeholder="0.00"
            value={costPrice}
            error={Boolean(fieldErrors.costPrice)}
          />
          {fieldErrors.costPrice ? (
            <AppText style={styles.fieldError}>{fieldErrors.costPrice}</AppText>
          ) : null}

          <AppInput
            keyboardType="decimal-pad"
            label="Selling Price *"
            onChangeText={setSellingPrice}
            placeholder="0.00"
            value={sellingPrice}
            error={Boolean(fieldErrors.sellingPrice)}
          />
          {fieldErrors.sellingPrice ? (
            <AppText style={styles.fieldError}>{fieldErrors.sellingPrice}</AppText>
          ) : null}
        </AppCard>

        <AppCard style={styles.sectionCard}>
          <View style={styles.sectionHeader}>
            <AppIcon name="success" size="sm" color={tokens.colors.primary} />
            <AppText variant="subtitle">Status</AppText>
          </View>

          <ToggleRow
            label="Active Product"
            description="Inactive products are hidden from normal workflows."
            value={isActive}
            onValueChange={setIsActive}
          />
          <ToggleRow
            label="Age Restricted"
            description="Enable for products that require age verification."
            value={isAgeRestricted}
            onValueChange={setIsAgeRestricted}
          />
        </AppCard>

        {errorMessage ? (
          <View style={styles.errorBox}>
            <AppIcon name="warning" size="sm" color={tokens.colors.error} />
            <AppText style={styles.errorText}>{errorMessage}</AppText>
          </View>
        ) : null}

        {successMessage ? (
          <View style={styles.successBox}>
            <AppIcon name="success" size="sm" color={tokens.colors.success} />
            <AppText style={styles.successText}>{successMessage}</AppText>
          </View>
        ) : null}

        <AppButton
          disabled={isSubmitting}
          loading={isSubmitting}
          mode="contained"
          onPress={handleSubmit}
          style={styles.submitButton}
        >
          {isEdit ? 'Save Changes' : 'Create Product'}
        </AppButton>
      </KeyboardAvoidingView>
    </AppScreen>
  );
}

function ToggleRow({
  label,
  description,
  value,
  onValueChange,
}: {
  label: string;
  description: string;
  value: boolean;
  onValueChange: (value: boolean) => void;
}) {
  return (
    <View style={styles.toggleRow}>
      <View style={styles.toggleTextCol}>
        <AppText>{label}</AppText>
        <AppText muted style={styles.toggleDescription}>
          {description}
        </AppText>
      </View>
      <Switch value={value} onValueChange={onValueChange} />
    </View>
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
  fieldError: {
    color: tokens.colors.error,
    fontSize: tokens.typography.sizeSm,
    marginBottom: tokens.spacing.sm,
    marginTop: 2,
  },
  toggleRow: {
    alignItems: 'center',
    borderBottomColor: '#ECF1F8',
    borderBottomWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: tokens.spacing.sm,
  },
  toggleTextCol: {
    flex: 1,
    marginRight: tokens.spacing.md,
  },
  toggleDescription: {
    fontSize: tokens.typography.sizeSm,
    marginTop: 2,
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
  successBox: {
    alignItems: 'center',
    backgroundColor: '#EAF7EF',
    borderColor: '#B8E3C6',
    borderRadius: tokens.radii.md,
    borderWidth: 1,
    flexDirection: 'row',
    gap: tokens.spacing.sm,
    marginBottom: tokens.spacing.sm,
    padding: tokens.spacing.sm,
  },
  successText: {
    color: tokens.colors.success,
    flex: 1,
    fontSize: tokens.typography.sizeSm,
  },
  submitButton: {
    marginBottom: tokens.spacing.xl,
    marginTop: tokens.spacing.sm,
  },
});

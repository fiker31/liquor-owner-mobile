import axios from 'axios';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';

import { api } from '../services/api';

type Product = {
  id: number;
  name: string;
  sku: string;
  barcode: string | null;
  selling_price: string | number;
  computed_stock: number;
};

function toMoney(value: string | number): string {
  const amount = typeof value === 'string' ? Number(value) : value;
  if (Number.isNaN(amount)) {
    return '$0.00';
  }
  return `$${amount.toFixed(2)}`;
}

function getCodeLabel(product: Product): string {
  if (product.sku) {
    return `SKU: ${product.sku}`;
  }
  if (product.barcode) {
    return `Barcode: ${product.barcode}`;
  }
  return 'No SKU / barcode';
}

export default function ProductsScreen() {
  const router = useRouter();

  const [products, setProducts] = useState<Product[]>([]);
  const [searchText, setSearchText] = useState('');
  const [activeQuery, setActiveQuery] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const fetchProducts = useCallback(async (mode: 'loading' | 'refresh' = 'loading') => {
    if (mode === 'loading') {
      setIsLoading(true);
    } else {
      setIsRefreshing(true);
    }

    setErrorMessage('');
    try {
      const params = activeQuery.trim() ? { q: activeQuery.trim() } : undefined;
      const response = await api.get<Product[]>('/products/', { params });
      setProducts(response.data);
    } catch (error) {
      if (axios.isAxiosError(error)) {
        const detail = error.response?.data?.detail;
        if (typeof detail === 'string') {
          setErrorMessage(detail);
        } else {
          setErrorMessage('Could not load products. Please try again.');
        }
      } else {
        setErrorMessage('Unexpected error while loading products.');
      }
    } finally {
      if (mode === 'loading') {
        setIsLoading(false);
      } else {
        setIsRefreshing(false);
      }
    }
  }, [activeQuery]);

  useEffect(() => {
    fetchProducts('loading');
  }, [fetchProducts]);

  const emptyText = useMemo(() => {
    if (activeQuery.trim()) {
      return 'No products match your search.';
    }
    return 'No products yet.';
  }, [activeQuery]);

  function applySearch() {
    setActiveQuery(searchText);
  }

  function clearSearch() {
    setSearchText('');
    setActiveQuery('');
  }

  function openCreateProduct() {
    router.push({ pathname: '/product-form', params: { mode: 'create' } });
  }

  function openEditProduct(product: Product) {
    router.push({
      pathname: '/product-form',
      params: { mode: 'edit', productId: String(product.id) },
    });
  }

  if (isLoading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" />
        <Text style={styles.loadingText}>Loading products...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.headerRow}>
        <Text style={styles.title}>Products</Text>
        <Pressable onPress={openCreateProduct} style={styles.addButton}>
          <Text style={styles.addButtonText}>Add Product</Text>
        </Pressable>
      </View>

      <View style={styles.searchRow}>
        <TextInput
          autoCapitalize="none"
          autoCorrect={false}
          onChangeText={setSearchText}
          onSubmitEditing={applySearch}
          placeholder="Search name / SKU / barcode"
          returnKeyType="search"
          style={styles.searchInput}
          value={searchText}
        />
        <Pressable onPress={applySearch} style={styles.searchButton}>
          <Text style={styles.searchButtonText}>Search</Text>
        </Pressable>
      </View>

      {activeQuery ? (
        <Pressable onPress={clearSearch} style={styles.clearSearchButton}>
          <Text style={styles.clearSearchText}>Clear search</Text>
        </Pressable>
      ) : null}

      {errorMessage ? <Text style={styles.errorText}>{errorMessage}</Text> : null}

      <FlatList
        contentContainerStyle={products.length ? styles.listContent : styles.emptyListContent}
        data={products}
        keyExtractor={(item) => String(item.id)}
        refreshControl={
          <RefreshControl refreshing={isRefreshing} onRefresh={() => fetchProducts('refresh')} />
        }
        renderItem={({ item }) => (
          <Pressable onPress={() => openEditProduct(item)} style={styles.card}>
            <Text style={styles.cardTitle}>{item.name}</Text>
            <Text style={styles.cardMeta}>{getCodeLabel(item)}</Text>
            <View style={styles.cardBottomRow}>
              <Text style={styles.priceText}>{toMoney(item.selling_price)}</Text>
              <Text style={styles.stockText}>Stock: {item.computed_stock}</Text>
            </View>
          </Pressable>
        )}
        ListEmptyComponent={<Text style={styles.emptyText}>{emptyText}</Text>}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f7f8fa',
    paddingHorizontal: 16,
    paddingTop: 16,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#f7f8fa',
  },
  loadingText: {
    marginTop: 10,
    color: '#666',
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
  },
  addButton: {
    backgroundColor: '#1d4ed8',
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 8,
  },
  addButtonText: {
    color: '#fff',
    fontWeight: '600',
  },
  searchRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 8,
  },
  searchInput: {
    flex: 1,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  searchButton: {
    backgroundColor: '#0f766e',
    borderRadius: 8,
    paddingHorizontal: 14,
    justifyContent: 'center',
  },
  searchButtonText: {
    color: '#fff',
    fontWeight: '600',
  },
  clearSearchButton: {
    alignSelf: 'flex-start',
    marginBottom: 8,
  },
  clearSearchText: {
    color: '#1d4ed8',
    fontWeight: '500',
  },
  errorText: {
    color: '#c62828',
    marginBottom: 8,
  },
  listContent: {
    paddingBottom: 24,
  },
  emptyListContent: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  card: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#e6e6e6',
    borderRadius: 10,
    padding: 12,
    marginBottom: 10,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#111',
  },
  cardMeta: {
    marginTop: 4,
    color: '#666',
    fontSize: 13,
  },
  cardBottomRow: {
    marginTop: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  priceText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0f172a',
  },
  stockText: {
    fontSize: 14,
    color: '#374151',
  },
  emptyText: {
    color: '#666',
  },
});

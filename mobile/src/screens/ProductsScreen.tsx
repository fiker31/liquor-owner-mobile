import axios from 'axios';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  View,
  type ListRenderItem,
} from 'react-native';
import { useRouter } from 'expo-router';
import { TextInput as PaperTextInput } from 'react-native-paper';

import BarcodeScannerModal from '../components/BarcodeScannerModal';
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
    return `SKU ${product.sku}`;
  }
  if (product.barcode) {
    return `Barcode ${product.barcode}`;
  }
  return 'No SKU or barcode';
}

function getStockTone(stock: number): 'ok' | 'low' {
  if (stock <= 5) {
    return 'low';
  }
  return 'ok';
}

export default function ProductsScreen() {
  const router = useRouter();

  const [products, setProducts] = useState<Product[]>([]);
  const [searchText, setSearchText] = useState('');
  const [activeQuery, setActiveQuery] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [scannerVisible, setScannerVisible] = useState(false);
  const [scanMessage, setScanMessage] = useState('');
  const [isScanLookup, setIsScanLookup] = useState(false);
  const [scanNotFound, setScanNotFound] = useState(false);

  const fetchProducts = useCallback(
    async (mode: 'loading' | 'refresh' = 'loading') => {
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
        if (isScanLookup) {
          if (response.data.length === 0) {
            setScanMessage(
              `No product found for scanned barcode "${activeQuery.trim()}". You can search manually.`
            );
            setScanNotFound(true);
          } else {
            setScanMessage(`Scanned barcode matched ${response.data.length} product(s).`);
            setScanNotFound(false);
          }
          setIsScanLookup(false);
        }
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
        if (isScanLookup) {
          setScanMessage('Could not find scanned barcode. You can search manually.');
          setScanNotFound(true);
          setIsScanLookup(false);
        }
      } finally {
        if (mode === 'loading') {
          setIsLoading(false);
        } else {
          setIsRefreshing(false);
        }
      }
    },
    [activeQuery, isScanLookup]
  );

  useEffect(() => {
    fetchProducts('loading');
  }, [fetchProducts]);

  const emptyText = useMemo(() => {
    if (activeQuery.trim()) {
      return 'No products match your search.';
    }
    return 'No products yet. Add your first item.';
  }, [activeQuery]);

  const renderItem: ListRenderItem<Product> = useCallback(
    ({ item }) => <ProductRow product={item} onPress={() => openEditProduct(item)} />,
    []
  );

  function applySearch() {
    setActiveQuery(searchText);
  }

  function clearSearch() {
    setSearchText('');
    setActiveQuery('');
    setScanMessage('');
    setScanNotFound(false);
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

  function handleScannedBarcode(value: string) {
    setScannerVisible(false);
    setSearchText(value);
    setActiveQuery(value);
    setIsScanLookup(true);
    setScanMessage(`Scanned barcode: ${value}`);
  }

  if (isLoading) {
    return (
      <AppScreen>
        <LoadingState message="Loading products..." />
      </AppScreen>
    );
  }

  if (errorMessage && !products.length) {
    return (
      <AppScreen>
        <ErrorState
          title="Could not load products"
          message={errorMessage}
          onRetry={() => fetchProducts('refresh')}
        />
      </AppScreen>
    );
  }

  return (
    <AppScreen padded={false}>
      <View style={styles.container}>
        <FlatList
          contentContainerStyle={products.length ? styles.listContent : styles.emptyListContent}
          data={products}
          initialNumToRender={10}
          keyExtractor={(item) => String(item.id)}
          maxToRenderPerBatch={12}
          refreshControl={
            <RefreshControl refreshing={isRefreshing} onRefresh={() => fetchProducts('refresh')} />
          }
          renderItem={renderItem}
          removeClippedSubviews
          windowSize={8}
          ListHeaderComponent={
            <View style={styles.headerWrap}>
              <View style={styles.titleRow}>
                <View>
                  <AppText variant="title">Products</AppText>
                  <AppText muted>Search and manage your inventory</AppText>
                </View>
              </View>

              <AppCard style={styles.searchCard}>
                <View style={styles.searchInputRow}>
                  <AppInput
                    autoCapitalize="none"
                    autoCorrect={false}
                    left={<PaperTextInput.Icon icon="magnify" />}
                    onChangeText={setSearchText}
                    onSubmitEditing={applySearch}
                    placeholder="Search name, SKU, barcode"
                    returnKeyType="search"
                    value={searchText}
                    style={styles.searchInput}
                  />
                  <Pressable onPress={() => setScannerVisible(true)} style={styles.scanIconButton}>
                    <AppIcon name="barcode" size="md" color={tokens.colors.primary} />
                  </Pressable>
                </View>

                <View style={styles.searchActionsRow}>
                  <AppButton mode="contained" onPress={applySearch} style={styles.searchActionButton}>
                    Search
                  </AppButton>
                  {activeQuery ? (
                    <AppButton mode="text" onPress={clearSearch}>
                      Clear
                    </AppButton>
                  ) : null}
                </View>
              </AppCard>

              {scanMessage ? (
                <View style={styles.infoRow}>
                  <AppIcon name="barcode" size="sm" color={tokens.colors.textSecondary} />
                  <AppText muted style={styles.infoText}>
                    {scanMessage}
                  </AppText>
                </View>
              ) : null}

              {scanNotFound ? (
                <AppButton
                  mode="outlined"
                  onPress={() => {
                    setSearchText('');
                    setActiveQuery('');
                    setScanMessage('Enter name, SKU, or barcode manually.');
                    setScanNotFound(false);
                  }}
                  style={styles.manualSearchButton}
                >
                  Search Manually
                </AppButton>
              ) : null}

              {errorMessage ? (
                <View style={styles.errorBox}>
                  <AppIcon name="warning" size="sm" color={tokens.colors.error} />
                  <AppText style={styles.errorText}>{errorMessage}</AppText>
                </View>
              ) : null}
            </View>
          }
          ListEmptyComponent={<EmptyState title="No Products" message={emptyText} />}
        />

        <Pressable onPress={openCreateProduct} style={styles.fab}>
          <AppIcon name="add" size="md" color="#FFFFFF" />
          <AppText style={styles.fabText}>Add Product</AppText>
        </Pressable>
      </View>

      <BarcodeScannerModal
        visible={scannerVisible}
        title="Scan Product Barcode"
        onClose={() => setScannerVisible(false)}
        onScanned={handleScannedBarcode}
      />
    </AppScreen>
  );
}

function ProductRow({ product, onPress }: { product: Product; onPress: () => void }) {
  const stockTone = getStockTone(product.computed_stock);

  return (
    <Pressable onPress={onPress}>
      <AppCard style={styles.productCard}>
        <View style={styles.productTopRow}>
          <View style={styles.productTitleWrap}>
            <AppText variant="subtitle" numberOfLines={1}>
              {product.name}
            </AppText>
            <AppText muted style={styles.codeText} numberOfLines={1}>
              {getCodeLabel(product)}
            </AppText>
          </View>
          <View style={[styles.stockBadge, stockTone === 'low' ? styles.stockBadgeLow : styles.stockBadgeOk]}>
            <AppIcon
              name={stockTone === 'low' ? 'warning' : 'success'}
              size="sm"
              color={stockTone === 'low' ? tokens.colors.warning : tokens.colors.success}
            />
            <AppText style={[styles.stockText, stockTone === 'low' ? styles.stockTextLow : styles.stockTextOk]}>
              {product.computed_stock}
            </AppText>
          </View>
        </View>
        <View style={styles.productBottomRow}>
          <AppText muted>Selling Price</AppText>
          <AppText style={styles.priceText}>{toMoney(product.selling_price)}</AppText>
        </View>
      </AppCard>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  headerWrap: {
    paddingHorizontal: tokens.spacing.lg,
    paddingTop: tokens.spacing.lg,
    paddingBottom: tokens.spacing.sm,
  },
  titleRow: {
    marginBottom: tokens.spacing.md,
  },
  searchCard: {
    marginBottom: tokens.spacing.md,
  },
  searchInputRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: tokens.spacing.sm,
  },
  searchInput: {
    flex: 1,
  },
  scanIconButton: {
    alignItems: 'center',
    backgroundColor: '#EAF1FF',
    borderColor: '#C9DAFF',
    borderRadius: tokens.radii.md,
    borderWidth: 1,
    height: 50,
    justifyContent: 'center',
    width: 50,
  },
  searchActionsRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: tokens.spacing.sm,
    marginTop: tokens.spacing.sm,
  },
  searchActionButton: {
    minWidth: 110,
  },
  infoRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: tokens.spacing.sm,
    marginBottom: tokens.spacing.sm,
  },
  infoText: {
    flex: 1,
    fontSize: tokens.typography.sizeSm,
  },
  manualSearchButton: {
    alignSelf: 'flex-start',
    marginBottom: tokens.spacing.sm,
  },
  errorBox: {
    alignItems: 'center',
    backgroundColor: '#FFF1F0',
    borderColor: '#F3C8C5',
    borderRadius: tokens.radii.md,
    borderWidth: 1,
    flexDirection: 'row',
    gap: tokens.spacing.sm,
    padding: tokens.spacing.sm,
  },
  errorText: {
    color: tokens.colors.error,
    flex: 1,
    fontSize: tokens.typography.sizeSm,
  },
  listContent: {
    paddingBottom: 96,
  },
  emptyListContent: {
    flexGrow: 1,
    paddingBottom: 96,
  },
  productCard: {
    marginBottom: tokens.spacing.sm,
    marginHorizontal: tokens.spacing.lg,
  },
  productTopRow: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  productTitleWrap: {
    flex: 1,
    marginRight: tokens.spacing.md,
  },
  codeText: {
    fontSize: tokens.typography.sizeSm,
    marginTop: 2,
  },
  stockBadge: {
    alignItems: 'center',
    borderRadius: tokens.radii.pill,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 2,
    paddingHorizontal: tokens.spacing.sm,
    paddingVertical: tokens.spacing.xs,
  },
  stockBadgeOk: {
    backgroundColor: '#E9F7EE',
    borderColor: '#B8E3C6',
  },
  stockBadgeLow: {
    backgroundColor: '#FFF3E3',
    borderColor: '#F1D5A2',
  },
  stockText: {
    fontSize: tokens.typography.sizeSm,
    fontWeight: '700',
  },
  stockTextOk: {
    color: tokens.colors.success,
  },
  stockTextLow: {
    color: tokens.colors.warning,
  },
  productBottomRow: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: tokens.spacing.md,
  },
  priceText: {
    fontSize: tokens.typography.sizeLg,
    fontWeight: '700',
  },
  fab: {
    alignItems: 'center',
    backgroundColor: tokens.colors.primary,
    borderRadius: tokens.radii.pill,
    bottom: tokens.spacing.lg,
    elevation: 5,
    flexDirection: 'row',
    gap: tokens.spacing.xs,
    paddingHorizontal: tokens.spacing.lg,
    paddingVertical: tokens.spacing.md,
    position: 'absolute',
    right: tokens.spacing.lg,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.16,
    shadowRadius: 12,
  },
  fabText: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
});

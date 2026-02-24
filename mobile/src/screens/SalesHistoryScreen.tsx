import axios from 'axios';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, FlatList, Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';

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

type SaleListItem = {
  id: number;
  created_at: string;
  total_amount: string | number;
  payment_method?: string | null;
};

const PAYMENT_METHODS = ['cash', 'card', 'bank'] as const;

function isValidDateInput(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) {
    return false;
  }
  return date.toISOString().slice(0, 10) === value;
}

function formatMoney(value: string | number): string {
  const amount = typeof value === 'string' ? Number(value) : value;
  if (Number.isNaN(amount)) {
    return '$0.00';
  }
  return `$${amount.toFixed(2)}`;
}

function formatDateTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }
  return date.toLocaleString();
}

export default function SalesHistoryScreen() {
  const router = useRouter();
  const [sales, setSales] = useState<SaleListItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'' | (typeof PAYMENT_METHODS)[number]>('');
  const listAnim = useRef(new Animated.Value(0)).current;

  const fetchSales = useCallback(
    async (mode: 'loading' | 'refresh' = 'loading') => {
      if (mode === 'loading') {
        setIsLoading(true);
      } else {
        setIsRefreshing(true);
      }

      setErrorMessage('');
      try {
        const start = startDate.trim();
        const end = endDate.trim();

        if (start && !isValidDateInput(start)) {
          setErrorMessage('Start date must be in YYYY-MM-DD format.');
          return;
        }
        if (end && !isValidDateInput(end)) {
          setErrorMessage('End date must be in YYYY-MM-DD format.');
          return;
        }
        if (start && end && start > end) {
          setErrorMessage('Start date cannot be after end date.');
          return;
        }

        const params: Record<string, string> = {};
        if (start) {
          params.start_date = start;
        }
        if (end) {
          params.end_date = end;
        }
        if (paymentMethod) {
          params.payment_method = paymentMethod;
        }

        const response = await api.get<SaleListItem[]>('/sales/', { params });
        setSales(response.data);
      } catch (error) {
        if (axios.isAxiosError(error)) {
          const detail = error.response?.data?.detail;
          if (typeof detail === 'string') {
            const normalized = detail.toLowerCase();
            if (normalized.includes('invalid start date')) {
              setStartDate('');
              setErrorMessage('Start date was invalid and has been cleared. Use YYYY-MM-DD.');
            } else if (normalized.includes('invalid end date')) {
              setEndDate('');
              setErrorMessage('End date was invalid and has been cleared. Use YYYY-MM-DD.');
            } else {
              setErrorMessage(detail);
            }
          } else {
            setErrorMessage('Could not load sales history.');
          }
        } else {
          setErrorMessage('Could not load sales history.');
        }
      } finally {
        if (mode === 'loading') {
          setIsLoading(false);
        } else {
          setIsRefreshing(false);
        }
      }
    },
    [startDate, endDate, paymentMethod]
  );

  useEffect(() => {
    fetchSales('loading');
  }, [fetchSales]);

  useEffect(() => {
    if (!sales.length) {
      return;
    }
    listAnim.setValue(0);
    Animated.timing(listAnim, {
      toValue: 1,
      duration: 260,
      useNativeDriver: true,
    }).start();
  }, [sales, listAnim]);

  const emptyMessage = useMemo(() => {
    if (startDate || endDate || paymentMethod) {
      return 'No sales found for current filters.';
    }
    return 'No sales yet.';
  }, [startDate, endDate, paymentMethod]);

  function applyFilters() {
    fetchSales('loading');
  }

  function clearFilters() {
    setStartDate('');
    setEndDate('');
    setPaymentMethod('');
    setErrorMessage('');
    void fetchSales('loading');
  }

  function clearFiltersAndRetry() {
    setStartDate('');
    setEndDate('');
    setPaymentMethod('');
    setErrorMessage('');
    void fetchSales('loading');
  }

  if (isLoading) {
    return (
      <AppScreen>
        <LoadingState message="Loading sales history..." />
      </AppScreen>
    );
  }

  if (errorMessage && !sales.length) {
    return (
      <AppScreen>
        <ErrorState
          title="Could not load sales history"
          message={errorMessage}
          onRetry={clearFiltersAndRetry}
          retryLabel="Clear Filters"
        />
      </AppScreen>
    );
  }

  return (
    <AppScreen padded={false}>
      <FlatList
        data={sales}
        keyExtractor={(item) => String(item.id)}
        refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={() => fetchSales('refresh')} />}
        contentContainerStyle={sales.length ? styles.listContent : styles.emptyContent}
        ListHeaderComponent={
          <View style={styles.headerWrap}>
            <View style={styles.titleRow}>
              <View>
                <AppText variant="title">Sales History</AppText>
                <AppText muted>Review completed transactions</AppText>
              </View>
            </View>

            <AppCard style={styles.filtersCard}>
              <View style={styles.filtersTitleRow}>
                <AppIcon name="search" size="sm" color={tokens.colors.primary} />
                <AppText variant="subtitle">Filters</AppText>
              </View>

              <View style={styles.inputsRow}>
                <AppInput
                  autoCapitalize="none"
                  label="Start Date"
                  onChangeText={setStartDate}
                  placeholder="YYYY-MM-DD"
                  value={startDate}
                  style={styles.inputHalf}
                />
                <AppInput
                  autoCapitalize="none"
                  label="End Date"
                  onChangeText={setEndDate}
                  placeholder="YYYY-MM-DD"
                  value={endDate}
                  style={styles.inputHalf}
                />
              </View>

              <View style={styles.methodsRow}>
                <PaymentMethodChip
                  label="ALL"
                  active={!paymentMethod}
                  onPress={() => setPaymentMethod('')}
                />
                {PAYMENT_METHODS.map((method) => (
                  <PaymentMethodChip
                    key={method}
                    label={method.toUpperCase()}
                    active={paymentMethod === method}
                    onPress={() => setPaymentMethod(method)}
                  />
                ))}
              </View>

              <View style={styles.actionsRow}>
                <AppButton mode="contained" onPress={applyFilters} style={styles.actionButton}>
                  Apply
                </AppButton>
                <AppButton mode="outlined" onPress={clearFilters} style={styles.actionButton}>
                  Clear
                </AppButton>
              </View>
            </AppCard>

            {errorMessage ? (
              <View style={styles.inlineError}>
                <AppIcon name="warning" size="sm" color={tokens.colors.error} />
                <AppText style={styles.inlineErrorText}>{errorMessage}</AppText>
              </View>
            ) : null}
          </View>
        }
        ListEmptyComponent={<EmptyState title="No Sales" message={emptyMessage} />}
        renderItem={({ item }) => (
          <Animated.View
            style={{
              opacity: listAnim,
              transform: [
                {
                  translateY: listAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [8, 0],
                  }),
                },
              ],
            }}
          >
            <Pressable
              style={styles.saleCardWrap}
              onPress={() =>
                router.push({ pathname: '/sale-detail', params: { saleId: String(item.id) } })
              }
            >
              <AppCard>
                <View style={styles.saleTopRow}>
                  <View>
                    <AppText variant="subtitle">Sale #{item.id}</AppText>
                    <AppText muted style={styles.saleDate}>
                      {formatDateTime(item.created_at)}
                    </AppText>
                  </View>
                  <View style={styles.chevron}>
                    <AppIcon name="salesHistory" size="sm" color={tokens.colors.primary} />
                  </View>
                </View>
                <View style={styles.saleBottomRow}>
                  <AppText style={styles.saleAmount}>{formatMoney(item.total_amount)}</AppText>
                  <View style={styles.methodBadge}>
                    <AppText style={styles.methodBadgeText}>
                      {item.payment_method ? item.payment_method.toUpperCase() : 'N/A'}
                    </AppText>
                  </View>
                </View>
              </AppCard>
            </Pressable>
          </Animated.View>
        )}
      />
    </AppScreen>
  );
}

function PaymentMethodChip({
  label,
  active,
  onPress,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable onPress={onPress} style={[styles.methodChip, active ? styles.methodChipActive : null]}>
      <AppText style={[styles.methodChipText, active ? styles.methodChipTextActive : null]}>{label}</AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  headerWrap: {
    paddingHorizontal: tokens.spacing.lg,
    paddingTop: tokens.spacing.lg,
    paddingBottom: tokens.spacing.sm,
  },
  titleRow: {
    marginBottom: tokens.spacing.md,
  },
  filtersCard: {
    marginBottom: tokens.spacing.md,
  },
  filtersTitleRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: tokens.spacing.sm,
    marginBottom: tokens.spacing.sm,
  },
  inputsRow: {
    flexDirection: 'row',
    gap: tokens.spacing.sm,
  },
  inputHalf: {
    flex: 1,
  },
  methodsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: tokens.spacing.sm,
    marginTop: tokens.spacing.sm,
  },
  methodChip: {
    backgroundColor: tokens.colors.surface,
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
  methodChipText: {
    fontSize: tokens.typography.sizeSm,
    fontWeight: '700',
  },
  methodChipTextActive: {
    color: '#FFFFFF',
  },
  actionsRow: {
    flexDirection: 'row',
    gap: tokens.spacing.sm,
    marginTop: tokens.spacing.md,
  },
  actionButton: {
    flex: 1,
  },
  inlineError: {
    alignItems: 'center',
    backgroundColor: '#FFF1F0',
    borderColor: '#F3C8C5',
    borderRadius: tokens.radii.md,
    borderWidth: 1,
    flexDirection: 'row',
    gap: tokens.spacing.sm,
    padding: tokens.spacing.sm,
  },
  inlineErrorText: {
    color: tokens.colors.error,
    flex: 1,
    fontSize: tokens.typography.sizeSm,
  },
  listContent: {
    paddingBottom: tokens.spacing.xl,
  },
  emptyContent: {
    flexGrow: 1,
    paddingBottom: tokens.spacing.xl,
  },
  saleCardWrap: {
    marginBottom: tokens.spacing.sm,
    marginHorizontal: tokens.spacing.lg,
  },
  saleTopRow: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: tokens.spacing.sm,
  },
  saleDate: {
    fontSize: tokens.typography.sizeSm,
    marginTop: 2,
  },
  chevron: {
    alignItems: 'center',
    backgroundColor: '#EAF1FF',
    borderRadius: tokens.radii.pill,
    height: 30,
    justifyContent: 'center',
    width: 30,
  },
  saleBottomRow: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  saleAmount: {
    fontSize: 24,
    fontWeight: '800',
  },
  methodBadge: {
    backgroundColor: tokens.colors.surfaceMuted,
    borderColor: tokens.colors.border,
    borderRadius: tokens.radii.pill,
    borderWidth: 1,
    paddingHorizontal: tokens.spacing.sm,
    paddingVertical: tokens.spacing.xs,
  },
  methodBadgeText: {
    color: tokens.colors.textSecondary,
    fontSize: tokens.typography.sizeSm,
    fontWeight: '700',
  },
});

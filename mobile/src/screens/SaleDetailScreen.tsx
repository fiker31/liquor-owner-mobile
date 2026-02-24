import axios from 'axios';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';

import { AppButton, AppCard, AppScreen, AppText, ErrorState, LoadingState } from '../components/ui';
import { api } from '../services/api';
import { tokens } from '../theme/tokens';
import { AppIcon } from '../ui/icons';

type SaleItem = {
  product_id: number;
  product_name: string;
  quantity: number;
  unit_price: string | number;
  line_total: string | number;
};

type SalePayment = {
  id: number;
  method: string;
  amount: string | number;
  reference: string;
  created_at: string;
} | null;

type SaleDetail = {
  id: number;
  created_at: string;
  total_amount: string | number;
  note: string;
  items: SaleItem[];
  payment: SalePayment;
};

type SaleDetailScreenProps = {
  saleId?: string;
};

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

export default function SaleDetailScreen({ saleId }: SaleDetailScreenProps) {
  const router = useRouter();
  const [sale, setSale] = useState<SaleDetail | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const receiptAnim = useRef(new Animated.Value(0)).current;

  const loadSaleDetail = useCallback(
    async (mode: 'loading' | 'refresh' = 'loading') => {
      if (!saleId) {
        setErrorMessage('Sale ID is missing.');
        setIsLoading(false);
        return;
      }

      if (mode === 'loading') {
        setIsLoading(true);
      } else {
        setIsRefreshing(true);
      }

      setErrorMessage('');
      try {
        const response = await api.get<SaleDetail>(`/sales/${saleId}/`);
        setSale(response.data);
      } catch (error) {
        if (axios.isAxiosError(error)) {
          const detail = error.response?.data?.detail;
          setErrorMessage(typeof detail === 'string' ? detail : 'Could not load sale detail.');
        } else {
          setErrorMessage('Could not load sale detail.');
        }
      } finally {
        if (mode === 'loading') {
          setIsLoading(false);
        } else {
          setIsRefreshing(false);
        }
      }
    },
    [saleId]
  );

  useEffect(() => {
    loadSaleDetail('loading');
  }, [loadSaleDetail]);

  useEffect(() => {
    if (!sale) {
      return;
    }
    receiptAnim.setValue(0);
    Animated.timing(receiptAnim, {
      toValue: 1,
      duration: 280,
      useNativeDriver: true,
    }).start();
  }, [sale, receiptAnim]);

  if (isLoading) {
    return (
      <AppScreen>
        <LoadingState message="Loading sale detail..." />
      </AppScreen>
    );
  }

  if (errorMessage || !sale) {
    return (
      <AppScreen>
        <ErrorState
          title="Could not load sale"
          message={errorMessage || 'Sale not found.'}
          onRetry={() => {
            if (router.canGoBack()) {
              router.back();
              return;
            }
            router.replace({ pathname: '/', params: { tab: 'Sales History' } });
          }}
          retryLabel="Back To Sales History"
        />
      </AppScreen>
    );
  }

  return (
    <AppScreen padded={false}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={() => loadSaleDetail('refresh')} />}
      >
        <Animated.View
          style={{
            opacity: receiptAnim,
            transform: [
              {
                translateY: receiptAnim.interpolate({
                  inputRange: [0, 1],
                  outputRange: [8, 0],
                }),
              },
            ],
          }}
        >
          <AppCard style={styles.receiptCard}>
            <View style={styles.receiptTop}>
              <View style={styles.successBadge}>
                <AppIcon name="success" size="sm" color={tokens.colors.success} />
                <AppText style={styles.successText}>Completed</AppText>
              </View>
              <AppText variant="title" style={styles.saleId}>
                Sale #{sale.id}
              </AppText>
              <AppText muted>{formatDateTime(sale.created_at)}</AppText>
              <AppText style={styles.totalAmount}>{formatMoney(sale.total_amount)}</AppText>
              {sale.note ? (
                <View style={styles.noteBox}>
                  <AppText muted style={styles.noteLabel}>
                    Note
                  </AppText>
                  <AppText>{sale.note}</AppText>
                </View>
              ) : null}
            </View>
          </AppCard>
        </Animated.View>

        <Animated.View
          style={{
            opacity: receiptAnim,
            transform: [
              {
                translateY: receiptAnim.interpolate({
                  inputRange: [0, 1],
                  outputRange: [10, 0],
                }),
              },
            ],
          }}
        >
          <AppCard style={styles.sectionCard}>
            <View style={styles.sectionTitleRow}>
              <AppIcon name="newSale" size="sm" color={tokens.colors.primary} />
              <AppText variant="subtitle">Payment Summary</AppText>
            </View>
            {sale.payment ? (
              <>
                <PaymentRow label="Method" value={sale.payment.method.toUpperCase()} />
                <PaymentRow label="Amount" value={formatMoney(sale.payment.amount)} />
                {sale.payment.reference ? (
                  <PaymentRow label="Reference" value={sale.payment.reference} />
                ) : null}
                <PaymentRow label="Time" value={formatDateTime(sale.payment.created_at)} />
              </>
            ) : (
              <AppText muted>No payment details.</AppText>
            )}
          </AppCard>
        </Animated.View>

        <Animated.View
          style={{
            opacity: receiptAnim,
            transform: [
              {
                translateY: receiptAnim.interpolate({
                  inputRange: [0, 1],
                  outputRange: [12, 0],
                }),
              },
            ],
          }}
        >
          <AppCard style={styles.sectionCard}>
            <View style={styles.sectionTitleRow}>
              <AppIcon name="products" size="sm" color={tokens.colors.primary} />
              <AppText variant="subtitle">Items</AppText>
            </View>
            {sale.items.length ? (
              sale.items.map((item) => (
                <View key={`${item.product_id}-${item.product_name}`} style={styles.itemRow}>
                  <View style={styles.itemLeft}>
                    <AppText>{item.product_name}</AppText>
                    <AppText muted style={styles.itemMeta}>
                      {item.quantity} x {formatMoney(item.unit_price)}
                    </AppText>
                  </View>
                  <AppText style={styles.itemLineTotal}>{formatMoney(item.line_total)}</AppText>
                </View>
              ))
            ) : (
              <AppText muted>No items.</AppText>
            )}
          </AppCard>
        </Animated.View>
      </ScrollView>
    </AppScreen>
  );
}

function PaymentRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.paymentRow}>
      <AppText muted>{label}</AppText>
      <AppText>{value}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: tokens.colors.background,
  },
  content: {
    padding: tokens.spacing.lg,
    paddingBottom: tokens.spacing.xl,
  },
  receiptCard: {
    marginBottom: tokens.spacing.md,
  },
  receiptTop: {
    alignItems: 'center',
  },
  successBadge: {
    alignItems: 'center',
    backgroundColor: '#EAF7EF',
    borderColor: '#B8E3C6',
    borderRadius: tokens.radii.pill,
    borderWidth: 1,
    flexDirection: 'row',
    gap: tokens.spacing.xs,
    marginBottom: tokens.spacing.sm,
    paddingHorizontal: tokens.spacing.md,
    paddingVertical: tokens.spacing.xs,
  },
  successText: {
    color: tokens.colors.success,
    fontSize: tokens.typography.sizeSm,
    fontWeight: '700',
  },
  saleId: {
    marginBottom: 2,
  },
  totalAmount: {
    fontSize: 32,
    fontWeight: '800',
    marginTop: tokens.spacing.sm,
  },
  noteBox: {
    alignSelf: 'stretch',
    backgroundColor: tokens.colors.surfaceMuted,
    borderColor: tokens.colors.border,
    borderRadius: tokens.radii.md,
    borderWidth: 1,
    marginTop: tokens.spacing.md,
    padding: tokens.spacing.sm,
  },
  noteLabel: {
    fontSize: tokens.typography.sizeSm,
    marginBottom: 2,
  },
  sectionCard: {
    marginBottom: tokens.spacing.md,
  },
  sectionTitleRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: tokens.spacing.sm,
    marginBottom: tokens.spacing.sm,
  },
  paymentRow: {
    alignItems: 'center',
    borderBottomColor: '#ECF1F8',
    borderBottomWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: tokens.spacing.sm,
  },
  itemRow: {
    alignItems: 'center',
    borderBottomColor: '#ECF1F8',
    borderBottomWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: tokens.spacing.sm,
  },
  itemLeft: {
    flex: 1,
    marginRight: tokens.spacing.sm,
  },
  itemMeta: {
    fontSize: tokens.typography.sizeSm,
    marginTop: 2,
  },
  itemLineTotal: {
    fontWeight: '700',
  },
});

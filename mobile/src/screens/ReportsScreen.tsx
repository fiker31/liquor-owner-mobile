import axios from 'axios';
import { useEffect, useRef, useState } from 'react';
import { Animated, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';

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

type PaymentTotals = {
  cash: string | number;
  card: string | number;
  bank: string | number;
};

type TopProduct = {
  product_id: number;
  product_name: string;
  sku: string;
  total_quantity: number;
};

type LowStockProduct = {
  product_id: number;
  product_name: string;
  sku: string;
  computed_stock: number;
};

type ReportsSummary = {
  total_sales_amount: string | number;
  sales_count: number;
  totals_by_payment_method: PaymentTotals;
  top_products_by_quantity: TopProduct[];
  low_stock_products: LowStockProduct[];
  total_expenses: string | number;
};

type DateRange = {
  startDate: string;
  endDate: string;
};

function formatMoney(value: string | number): string {
  const amount = typeof value === 'string' ? Number(value) : value;
  if (Number.isNaN(amount)) {
    return '$0.00';
  }
  return `$${amount.toFixed(2)}`;
}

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

export default function ReportsScreen() {
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [formResetKey, setFormResetKey] = useState(0);

  const [report, setReport] = useState<ReportsSummary | null>(null);
  const [lastRunRange, setLastRunRange] = useState<DateRange | null>(null);

  const [isLoading, setIsLoading] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const metricsAnim = useRef(new Animated.Value(0)).current;

  async function fetchReport(range: DateRange, mode: 'loading' | 'refresh' = 'loading') {
    if (mode === 'loading') {
      setIsLoading(true);
    } else {
      setIsRefreshing(true);
    }
    setErrorMessage('');

    try {
      const response = await api.get<ReportsSummary>('/reports/summary/', {
        params: {
          start_date: range.startDate,
          end_date: range.endDate,
        },
      });
      setReport(response.data);
      setLastRunRange(range);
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
          setErrorMessage('Could not load report summary.');
        }
      } else {
        setErrorMessage('Could not load report summary.');
      }
    } finally {
      if (mode === 'loading') {
        setIsLoading(false);
      } else {
        setIsRefreshing(false);
      }
    }
  }

  useEffect(() => {
    if (!report) {
      return;
    }
    metricsAnim.setValue(0);
    Animated.timing(metricsAnim, {
      toValue: 1,
      duration: 280,
      useNativeDriver: true,
    }).start();
  }, [metricsAnim, report]);

  function handleRunReport() {
    setErrorMessage('');
    const trimmedStart = startDate.trim();
    const trimmedEnd = endDate.trim();

    if (!trimmedStart || !trimmedEnd) {
      setErrorMessage('Start date and end date are required.');
      return;
    }
    if (!isValidDateInput(trimmedStart)) {
      setErrorMessage('Start date must be in YYYY-MM-DD format.');
      return;
    }
    if (!isValidDateInput(trimmedEnd)) {
      setErrorMessage('End date must be in YYYY-MM-DD format.');
      return;
    }
    if (trimmedStart > trimmedEnd) {
      setErrorMessage('Start date cannot be after end date.');
      return;
    }

    fetchReport({ startDate: trimmedStart, endDate: trimmedEnd }, 'loading');
  }

  function handleRefresh() {
    if (!lastRunRange) {
      return;
    }
    fetchReport(lastRunRange, 'refresh');
  }

  function clearDatesForRetry() {
    setStartDate('');
    setEndDate('');
    setErrorMessage('');
    setLastRunRange(null);
    setReport(null);
    setFormResetKey((prev) => prev + 1);
  }

  if (isLoading && !report) {
    return (
      <AppScreen>
        <LoadingState message="Running report..." />
      </AppScreen>
    );
  }

  return (
    <AppScreen padded={false}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={handleRefresh} />}
      >
        <View style={styles.headerRow}>
          <View>
            <AppText variant="title">Reports</AppText>
            <AppText muted>Business analytics snapshot</AppText>
          </View>
          <View style={styles.headerIcon}>
            <AppIcon name="reports" size="lg" color={tokens.colors.primary} />
          </View>
        </View>

        <AppCard style={styles.sectionCard} key={formResetKey}>
          <View style={styles.sectionTitleRow}>
            <AppIcon name="search" size="sm" color={tokens.colors.primary} />
            <AppText variant="subtitle">Date Range</AppText>
          </View>
          <View style={styles.dateInputsRow}>
            <AppInput
              autoCapitalize="none"
              label="Start Date"
              onChangeText={setStartDate}
              placeholder="YYYY-MM-DD"
              value={startDate}
              style={styles.dateInput}
            />
            <AppInput
              autoCapitalize="none"
              label="End Date"
              onChangeText={setEndDate}
              placeholder="YYYY-MM-DD"
              value={endDate}
              style={styles.dateInput}
            />
          </View>
          <AppButton mode="contained" onPress={handleRunReport} loading={isLoading} disabled={isLoading}>
            Run Report
          </AppButton>
        </AppCard>

        {errorMessage ? (
          <ErrorState
            title="Report Error"
            message={errorMessage}
            onRetry={clearDatesForRetry}
            retryLabel="Clear Data & Try Again"
          />
        ) : null}

        {!report && !isLoading ? (
          <EmptyState title="No Report Yet" message="Choose a date range and run report." />
        ) : null}

        {report ? (
          <Animated.View
            style={{
              opacity: metricsAnim,
              transform: [
                {
                  translateY: metricsAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [8, 0],
                  }),
                },
              ],
            }}
          >
            <View style={styles.metricsRow}>
              <MetricCard
                icon="newSale"
                label="Total Sales"
                value={formatMoney(report.total_sales_amount)}
              />
              <MetricCard icon="salesHistory" label="Sales Count" value={String(report.sales_count)} />
              <MetricCard icon="expenses" label="Expenses" value={formatMoney(report.total_expenses)} />
            </View>

            <AppCard style={styles.sectionCard}>
              <View style={styles.sectionTitleRow}>
                <AppIcon name="newSale" size="sm" color={tokens.colors.primary} />
                <AppText variant="subtitle">Payment Totals</AppText>
              </View>
              <SummaryRow label="Cash" value={formatMoney(report.totals_by_payment_method.cash)} />
              <SummaryRow label="Card" value={formatMoney(report.totals_by_payment_method.card)} />
              <SummaryRow label="Bank" value={formatMoney(report.totals_by_payment_method.bank)} />
            </AppCard>

            <AppCard style={styles.sectionCard}>
              <View style={styles.sectionTitleRow}>
                <AppIcon name="products" size="sm" color={tokens.colors.primary} />
                <AppText variant="subtitle">Top Products By Quantity</AppText>
              </View>
              {report.top_products_by_quantity.length ? (
                report.top_products_by_quantity.map((product) => (
                  <SummaryRow
                    key={product.product_id}
                    label={`${product.product_name} (${product.sku || 'N/A'})`}
                    value={`Qty ${product.total_quantity}`}
                  />
                ))
              ) : (
                <EmptyState title="No Product Sales" message="No product sales in this date range." />
              )}
            </AppCard>

            <AppCard style={styles.sectionCard}>
              <View style={styles.sectionTitleRow}>
                <AppIcon name="warning" size="sm" color={tokens.colors.warning} />
                <AppText variant="subtitle">Low Stock Products</AppText>
              </View>
              {report.low_stock_products.length ? (
                report.low_stock_products.map((product) => (
                  <SummaryRow
                    key={product.product_id}
                    label={`${product.product_name} (${product.sku || 'N/A'})`}
                    value={`Stock ${product.computed_stock}`}
                    warning={product.computed_stock <= 5}
                  />
                ))
              ) : (
                <EmptyState title="No Low Stock Items" message="All products are above low-stock threshold." />
              )}
            </AppCard>
          </Animated.View>
        ) : null}
      </ScrollView>
    </AppScreen>
  );
}

function MetricCard({ icon, label, value }: { icon: 'newSale' | 'salesHistory' | 'expenses'; label: string; value: string }) {
  return (
    <AppCard style={styles.metricCard}>
      <View style={styles.metricIconWrap}>
        <AppIcon name={icon} size="sm" color={tokens.colors.primary} />
      </View>
      <AppText muted style={styles.metricLabel}>
        {label}
      </AppText>
      <AppText style={styles.metricValue}>{value}</AppText>
    </AppCard>
  );
}

function SummaryRow({
  label,
  value,
  warning = false,
}: {
  label: string;
  value: string;
  warning?: boolean;
}) {
  return (
    <View style={styles.summaryRow}>
      <AppText style={styles.summaryLabel}>{label}</AppText>
      <AppText style={warning ? styles.summaryValueWarning : styles.summaryValue}>{value}</AppText>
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
    marginBottom: tokens.spacing.sm,
  },
  dateInputsRow: {
    flexDirection: 'row',
    gap: tokens.spacing.sm,
    marginBottom: tokens.spacing.sm,
  },
  dateInput: {
    flex: 1,
  },
  metricsRow: {
    gap: tokens.spacing.sm,
    marginBottom: tokens.spacing.md,
  },
  metricCard: {
    marginBottom: 0,
  },
  metricIconWrap: {
    alignItems: 'center',
    backgroundColor: '#EAF1FF',
    borderRadius: tokens.radii.pill,
    height: 30,
    justifyContent: 'center',
    marginBottom: tokens.spacing.sm,
    width: 30,
  },
  metricLabel: {
    fontSize: tokens.typography.sizeSm,
    marginBottom: 2,
  },
  metricValue: {
    fontSize: 26,
    fontWeight: '800',
  },
  summaryRow: {
    alignItems: 'center',
    borderBottomColor: '#ECF1F8',
    borderBottomWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: tokens.spacing.sm,
  },
  summaryLabel: {
    flex: 1,
    marginRight: tokens.spacing.sm,
  },
  summaryValue: {
    fontWeight: '700',
  },
  summaryValueWarning: {
    color: tokens.colors.warning,
    fontWeight: '700',
  },
});

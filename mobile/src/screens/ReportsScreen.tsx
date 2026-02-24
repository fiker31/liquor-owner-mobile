import axios from 'axios';
import { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { api } from '../services/api';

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

  const [report, setReport] = useState<ReportsSummary | null>(null);
  const [lastRunRange, setLastRunRange] = useState<DateRange | null>(null);

  const [isLoading, setIsLoading] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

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
        setErrorMessage(typeof detail === 'string' ? detail : 'Could not load report summary.');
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

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={handleRefresh} />}
    >
      <Text style={styles.title}>Reports</Text>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Date Range</Text>
        <TextInput
          value={startDate}
          onChangeText={setStartDate}
          placeholder="Start date (YYYY-MM-DD)"
          style={styles.input}
          autoCapitalize="none"
        />
        <TextInput
          value={endDate}
          onChangeText={setEndDate}
          placeholder="End date (YYYY-MM-DD)"
          style={styles.input}
          autoCapitalize="none"
        />
        <Pressable style={styles.runButton} onPress={handleRunReport} disabled={isLoading}>
          {isLoading ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.runButtonText}>Run Report</Text>
          )}
        </Pressable>
      </View>

      {errorMessage ? <Text style={styles.errorText}>{errorMessage}</Text> : null}

      {!report && !isLoading ? (
        <Text style={styles.emptyText}>Run a report to see summary data.</Text>
      ) : null}

      {report ? (
        <>
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Summary</Text>
            <Text style={styles.metricText}>
              Total Sales Amount: {formatMoney(report.total_sales_amount)}
            </Text>
            <Text style={styles.metricText}>Sales Count: {report.sales_count}</Text>
            <Text style={styles.metricText}>Total Expenses: {formatMoney(report.total_expenses)}</Text>
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Totals By Payment Method</Text>
            <Text style={styles.metricText}>
              Cash: {formatMoney(report.totals_by_payment_method.cash)}
            </Text>
            <Text style={styles.metricText}>
              Card: {formatMoney(report.totals_by_payment_method.card)}
            </Text>
            <Text style={styles.metricText}>
              Bank: {formatMoney(report.totals_by_payment_method.bank)}
            </Text>
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Top Products By Quantity</Text>
            {report.top_products_by_quantity.length ? (
              report.top_products_by_quantity.map((product) => (
                <View key={product.product_id} style={styles.listRow}>
                  <Text style={styles.listPrimary}>
                    {product.product_name} ({product.sku})
                  </Text>
                  <Text style={styles.listSecondary}>Qty sold: {product.total_quantity}</Text>
                </View>
              ))
            ) : (
              <Text style={styles.emptyInlineText}>No product sales in this date range.</Text>
            )}
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Low Stock Products</Text>
            {report.low_stock_products.length ? (
              report.low_stock_products.map((product) => (
                <View key={product.product_id} style={styles.listRow}>
                  <Text style={styles.listPrimary}>
                    {product.product_name} ({product.sku})
                  </Text>
                  <Text style={styles.listSecondary}>Current stock: {product.computed_stock}</Text>
                </View>
              ))
            ) : (
              <Text style={styles.emptyInlineText}>No low-stock products.</Text>
            )}
          </View>
        </>
      ) : null}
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
  section: {
    backgroundColor: '#fff',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#e6e6e6',
    padding: 12,
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 8,
  },
  input: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: '#fff',
    marginBottom: 8,
  },
  runButton: {
    backgroundColor: '#1d4ed8',
    borderRadius: 8,
    paddingVertical: 12,
    alignItems: 'center',
  },
  runButtonText: {
    color: '#fff',
    fontWeight: '600',
  },
  errorText: {
    color: '#c62828',
    marginBottom: 10,
  },
  emptyText: {
    color: '#666',
    marginBottom: 10,
  },
  metricText: {
    marginBottom: 6,
    color: '#111827',
  },
  listRow: {
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f1f1',
  },
  listPrimary: {
    fontWeight: '600',
    color: '#111827',
  },
  listSecondary: {
    marginTop: 2,
    color: '#374151',
  },
  emptyInlineText: {
    color: '#666',
  },
});

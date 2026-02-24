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

type SaleListItem = {
  id: number;
  created_at: string;
  total_amount: string | number;
  payment_method?: string | null;
};

const PAYMENT_METHODS = ['cash', 'card', 'bank'] as const;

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

  const fetchSales = useCallback(
    async (mode: 'loading' | 'refresh' = 'loading') => {
      if (mode === 'loading') {
        setIsLoading(true);
      } else {
        setIsRefreshing(true);
      }

      setErrorMessage('');
      try {
        const params: Record<string, string> = {};
        if (startDate.trim()) {
          params.start_date = startDate.trim();
        }
        if (endDate.trim()) {
          params.end_date = endDate.trim();
        }
        if (paymentMethod) {
          params.payment_method = paymentMethod;
        }

        const response = await api.get<SaleListItem[]>('/sales/', { params });
        setSales(response.data);
      } catch (error) {
        if (axios.isAxiosError(error)) {
          const detail = error.response?.data?.detail;
          setErrorMessage(typeof detail === 'string' ? detail : 'Could not load sales history.');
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
  }

  if (isLoading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" />
        <Text style={styles.loadingText}>Loading sales history...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Sales History</Text>

      <View style={styles.filtersCard}>
        <Text style={styles.filtersTitle}>Filters (optional)</Text>

        <TextInput
          style={styles.input}
          value={startDate}
          onChangeText={setStartDate}
          placeholder="Start date (YYYY-MM-DD)"
          autoCapitalize="none"
        />

        <TextInput
          style={styles.input}
          value={endDate}
          onChangeText={setEndDate}
          placeholder="End date (YYYY-MM-DD)"
          autoCapitalize="none"
        />

        <View style={styles.methodsRow}>
          <Pressable
            onPress={() => setPaymentMethod('')}
            style={[styles.methodChip, !paymentMethod ? styles.methodChipActive : null]}
          >
            <Text style={[styles.methodText, !paymentMethod ? styles.methodTextActive : null]}>
              ALL
            </Text>
          </Pressable>
          {PAYMENT_METHODS.map((method) => {
            const isActive = paymentMethod === method;
            return (
              <Pressable
                key={method}
                onPress={() => setPaymentMethod(method)}
                style={[styles.methodChip, isActive ? styles.methodChipActive : null]}
              >
                <Text style={[styles.methodText, isActive ? styles.methodTextActive : null]}>
                  {method.toUpperCase()}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.filterButtonsRow}>
          <Pressable onPress={applyFilters} style={styles.applyButton}>
            <Text style={styles.applyButtonText}>Apply</Text>
          </Pressable>
          <Pressable onPress={clearFilters} style={styles.clearButton}>
            <Text style={styles.clearButtonText}>Clear</Text>
          </Pressable>
        </View>
      </View>

      {errorMessage ? <Text style={styles.errorText}>{errorMessage}</Text> : null}

      <FlatList
        data={sales}
        keyExtractor={(item) => String(item.id)}
        refreshControl={
          <RefreshControl refreshing={isRefreshing} onRefresh={() => fetchSales('refresh')} />
        }
        contentContainerStyle={sales.length ? styles.listContent : styles.emptyContent}
        ListEmptyComponent={<Text style={styles.emptyText}>{emptyMessage}</Text>}
        renderItem={({ item }) => (
          <Pressable
            style={styles.saleCard}
            onPress={() => router.push({ pathname: '/sale-detail', params: { saleId: String(item.id) } })}
          >
            <Text style={styles.saleTitle}>Sale #{item.id}</Text>
            <Text style={styles.saleMeta}>{formatDateTime(item.created_at)}</Text>
            <View style={styles.saleBottomRow}>
              <Text style={styles.saleAmount}>{formatMoney(item.total_amount)}</Text>
              <Text style={styles.saleMethod}>
                {item.payment_method ? item.payment_method.toUpperCase() : 'PAYMENT N/A'}
              </Text>
            </View>
          </Pressable>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f7f8fa',
    padding: 16,
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f7f8fa',
    padding: 24,
  },
  loadingText: {
    marginTop: 10,
    color: '#666',
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    marginBottom: 10,
  },
  filtersCard: {
    backgroundColor: '#fff',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#e6e6e6',
    padding: 12,
    marginBottom: 10,
  },
  filtersTitle: {
    fontWeight: '600',
    marginBottom: 8,
  },
  input: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 8,
  },
  methodsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 10,
  },
  methodChip: {
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
    backgroundColor: '#fff',
  },
  methodChipActive: {
    backgroundColor: '#1d4ed8',
    borderColor: '#1d4ed8',
  },
  methodText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#374151',
  },
  methodTextActive: {
    color: '#fff',
  },
  filterButtonsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  applyButton: {
    flex: 1,
    backgroundColor: '#0f766e',
    borderRadius: 8,
    paddingVertical: 10,
    alignItems: 'center',
  },
  applyButtonText: {
    color: '#fff',
    fontWeight: '600',
  },
  clearButton: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 8,
    paddingVertical: 10,
    alignItems: 'center',
    backgroundColor: '#fff',
  },
  clearButtonText: {
    color: '#374151',
    fontWeight: '600',
  },
  errorText: {
    color: '#c62828',
    marginBottom: 8,
  },
  listContent: {
    paddingBottom: 24,
  },
  emptyContent: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyText: {
    color: '#666',
  },
  saleCard: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#e6e6e6',
    borderRadius: 10,
    padding: 12,
    marginBottom: 10,
  },
  saleTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#111827',
  },
  saleMeta: {
    marginTop: 4,
    color: '#6b7280',
    fontSize: 13,
  },
  saleBottomRow: {
    marginTop: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  saleAmount: {
    fontSize: 16,
    fontWeight: '700',
    color: '#111827',
  },
  saleMethod: {
    fontSize: 12,
    fontWeight: '600',
    color: '#374151',
  },
});

import axios from 'axios';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { api } from '../services/api';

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
  const [sale, setSale] = useState<SaleDetail | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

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

  if (isLoading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" />
        <Text style={styles.loadingText}>Loading sale detail...</Text>
      </View>
    );
  }

  if (errorMessage || !sale) {
    return (
      <View style={styles.centered}>
        <Text style={styles.errorText}>{errorMessage || 'Sale not found.'}</Text>
        <Pressable onPress={() => loadSaleDetail('loading')} style={styles.retryButton}>
          <Text style={styles.retryButtonText}>Retry</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl refreshing={isRefreshing} onRefresh={() => loadSaleDetail('refresh')} />
      }
    >
      <Text style={styles.title}>Sale #{sale.id}</Text>
      <Text style={styles.metaText}>{formatDateTime(sale.created_at)}</Text>
      <Text style={styles.totalText}>Total: {formatMoney(sale.total_amount)}</Text>
      {sale.note ? <Text style={styles.noteText}>Note: {sale.note}</Text> : null}

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Items</Text>
        {sale.items.length ? (
          sale.items.map((item) => (
            <View key={`${item.product_id}-${item.product_name}`} style={styles.itemRow}>
              <Text style={styles.itemName}>{item.product_name}</Text>
              <Text style={styles.itemMeta}>
                {item.quantity} x {formatMoney(item.unit_price)} = {formatMoney(item.line_total)}
              </Text>
            </View>
          ))
        ) : (
          <Text style={styles.emptyText}>No items.</Text>
        )}
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Payment</Text>
        {sale.payment ? (
          <>
            <Text style={styles.paymentText}>Method: {sale.payment.method.toUpperCase()}</Text>
            <Text style={styles.paymentText}>Amount: {formatMoney(sale.payment.amount)}</Text>
            {sale.payment.reference ? (
              <Text style={styles.paymentText}>Reference: {sale.payment.reference}</Text>
            ) : null}
            <Text style={styles.paymentText}>
              Time: {formatDateTime(sale.payment.created_at)}
            </Text>
          </>
        ) : (
          <Text style={styles.emptyText}>No payment details.</Text>
        )}
      </View>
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
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
    backgroundColor: '#f7f8fa',
  },
  loadingText: {
    marginTop: 10,
    color: '#666',
  },
  errorText: {
    color: '#c62828',
    textAlign: 'center',
  },
  retryButton: {
    marginTop: 12,
    backgroundColor: '#1d4ed8',
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  retryButtonText: {
    color: '#fff',
    fontWeight: '600',
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
  },
  metaText: {
    marginTop: 4,
    color: '#6b7280',
  },
  totalText: {
    marginTop: 8,
    fontSize: 20,
    fontWeight: '700',
  },
  noteText: {
    marginTop: 6,
    color: '#374151',
  },
  section: {
    backgroundColor: '#fff',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#e6e6e6',
    padding: 12,
    marginTop: 12,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 8,
  },
  itemRow: {
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f1f1',
  },
  itemName: {
    fontWeight: '600',
    color: '#111827',
  },
  itemMeta: {
    marginTop: 2,
    color: '#374151',
  },
  paymentText: {
    marginBottom: 6,
    color: '#111827',
  },
  emptyText: {
    color: '#666',
  },
});

import axios from 'axios';
import { useCallback, useEffect, useState } from 'react';
import { useNavigation, type NavigationProp } from '@react-navigation/native';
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
import type { RootTabParamList } from '../types/navigation';

type RecentSale = {
  id: number;
  created_at: string;
  total_amount: string | number;
  payment_method: string | null;
};

type RecentStockMovement = {
  id: number;
  product_id: number;
  product_name: string;
  movement_type: string;
  quantity: number;
  note: string;
  created_at: string;
};

type DashboardSummary = {
  today_sales_total: string | number;
  today_sales_count: number;
  low_stock_count: number;
  recent_sales: RecentSale[];
  recent_stock_movements: RecentStockMovement[];
};

function toMoney(value: string | number): string {
  const amount = typeof value === 'string' ? Number(value) : value;
  if (Number.isNaN(amount)) {
    return '$0.00';
  }
  return `$${amount.toFixed(2)}`;
}

export default function DashboardScreen() {
  const navigation = useNavigation<NavigationProp<RootTabParamList>>();
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const fetchSummary = useCallback(async (mode: 'loading' | 'refresh' = 'loading') => {
    if (mode === 'loading') {
      setIsLoading(true);
    } else {
      setIsRefreshing(true);
    }

    setErrorMessage('');
    try {
      const response = await api.get<DashboardSummary>('/dashboard/summary/');
      setSummary(response.data);
    } catch (error) {
      if (axios.isAxiosError(error)) {
        const detail = error.response?.data?.detail;
        if (typeof detail === 'string') {
          setErrorMessage(detail);
        } else {
          setErrorMessage('Could not load dashboard summary. Please try again.');
        }
      } else {
        setErrorMessage('Unexpected error while loading dashboard.');
      }
    } finally {
      if (mode === 'loading') {
        setIsLoading(false);
      } else {
        setIsRefreshing(false);
      }
    }
  }, []);

  useEffect(() => {
    fetchSummary('loading');
  }, [fetchSummary]);

  if (isLoading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" />
        <Text style={styles.loadingText}>Loading dashboard...</Text>
      </View>
    );
  }

  if (errorMessage && !summary) {
    return (
      <ScrollView
        contentContainerStyle={styles.centered}
        refreshControl={
          <RefreshControl refreshing={isRefreshing} onRefresh={() => fetchSummary('refresh')} />
        }
      >
        <Text style={styles.errorTitle}>Could not load dashboard</Text>
        <Text style={styles.errorText}>{errorMessage}</Text>
      </ScrollView>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl refreshing={isRefreshing} onRefresh={() => fetchSummary('refresh')} />
      }
    >
      <Text style={styles.title}>Dashboard</Text>
      {errorMessage ? <Text style={styles.inlineError}>{errorMessage}</Text> : null}

      <View style={styles.cardsRow}>
        <View style={styles.card}>
          <Text style={styles.cardLabel}>Today Sales</Text>
          <Text style={styles.cardValue}>{toMoney(summary?.today_sales_total ?? 0)}</Text>
        </View>
        <View style={styles.card}>
          <Text style={styles.cardLabel}>Sales Count</Text>
          <Text style={styles.cardValue}>{summary?.today_sales_count ?? 0}</Text>
        </View>
        <View style={styles.card}>
          <Text style={styles.cardLabel}>Low Stock</Text>
          <Text style={styles.cardValue}>{summary?.low_stock_count ?? 0}</Text>
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Quick Actions</Text>
        <View style={styles.quickActionsRow}>
          <Pressable style={styles.quickActionButton} onPress={() => navigation.navigate('Products')}>
            <Text style={styles.quickActionText}>Products</Text>
          </Pressable>
          <Pressable style={styles.quickActionButton} onPress={() => navigation.navigate('Inventory')}>
            <Text style={styles.quickActionText}>Inventory</Text>
          </Pressable>
          <Pressable style={styles.quickActionButton} onPress={() => navigation.navigate('New Sale')}>
            <Text style={styles.quickActionText}>New Sale</Text>
          </Pressable>
          <Pressable style={styles.quickActionButton} onPress={() => navigation.navigate('Sales History')}>
            <Text style={styles.quickActionText}>Sales History</Text>
          </Pressable>
          <Pressable style={styles.quickActionButton} onPress={() => navigation.navigate('Reports')}>
            <Text style={styles.quickActionText}>Reports</Text>
          </Pressable>
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Recent Sales</Text>
        {summary?.recent_sales?.length ? (
          summary.recent_sales.map((sale) => (
            <View key={sale.id} style={styles.listItem}>
              <Text style={styles.listPrimary}>Sale #{sale.id}</Text>
              <Text style={styles.listSecondary}>
                {toMoney(sale.total_amount)} {sale.payment_method ? `| ${sale.payment_method}` : ''}
              </Text>
            </View>
          ))
        ) : (
          <Text style={styles.emptyText}>No recent sales.</Text>
        )}
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Recent Stock Movements</Text>
        {summary?.recent_stock_movements?.length ? (
          summary.recent_stock_movements.map((movement) => (
            <View key={movement.id} style={styles.listItem}>
              <Text style={styles.listPrimary}>{movement.product_name}</Text>
              <Text style={styles.listSecondary}>
                {movement.movement_type} | Qty {movement.quantity}
              </Text>
            </View>
          ))
        ) : (
          <Text style={styles.emptyText}>No recent stock movements.</Text>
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
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    backgroundColor: '#f7f8fa',
  },
  loadingText: {
    marginTop: 10,
    color: '#666',
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    marginBottom: 12,
  },
  cardsRow: {
    gap: 10,
    marginBottom: 18,
  },
  card: {
    backgroundColor: '#fff',
    borderRadius: 10,
    padding: 14,
    borderWidth: 1,
    borderColor: '#e9e9e9',
  },
  cardLabel: {
    fontSize: 13,
    color: '#666',
    marginBottom: 4,
  },
  cardValue: {
    fontSize: 22,
    fontWeight: '700',
    color: '#111',
  },
  section: {
    backgroundColor: '#fff',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#e9e9e9',
    marginBottom: 14,
    padding: 12,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '600',
    marginBottom: 8,
  },
  quickActionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  quickActionButton: {
    backgroundColor: '#eef2ff',
    borderWidth: 1,
    borderColor: '#c7d2fe',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  quickActionText: {
    color: '#1e3a8a',
    fontWeight: '600',
    fontSize: 12,
  },
  listItem: {
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f1f1',
  },
  listPrimary: {
    fontSize: 15,
    fontWeight: '500',
  },
  listSecondary: {
    marginTop: 2,
    color: '#666',
    fontSize: 13,
  },
  emptyText: {
    color: '#777',
    paddingVertical: 6,
  },
  errorTitle: {
    fontSize: 20,
    fontWeight: '600',
    marginBottom: 8,
  },
  errorText: {
    color: '#c62828',
    textAlign: 'center',
  },
  inlineError: {
    color: '#c62828',
    marginBottom: 10,
  },
});

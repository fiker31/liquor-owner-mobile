import axios from 'axios';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Animated, FlatList, Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';

import {
  AppButton,
  AppCard,
  AppScreen,
  AppText,
  EmptyState,
  ErrorState,
  LoadingState,
} from '../components/ui';
import { api } from '../services/api';
import { tokens } from '../theme/tokens';
import { AppIcon } from '../ui/icons';

type Expense = {
  id: number;
  title: string;
  amount: string | number;
  note: string;
  expense_date: string;
};

function formatMoney(value: string | number): string {
  const amount = typeof value === 'string' ? Number(value) : value;
  if (Number.isNaN(amount)) {
    return '$0.00';
  }
  return `$${amount.toFixed(2)}`;
}

export default function ExpenseListScreen() {
  const router = useRouter();
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const listAnim = useRef(new Animated.Value(0)).current;

  const fetchExpenses = useCallback(async (mode: 'loading' | 'refresh' = 'loading') => {
    if (mode === 'loading') {
      setIsLoading(true);
    } else {
      setIsRefreshing(true);
    }

    setErrorMessage('');
    try {
      const response = await api.get<Expense[]>('/expenses/');
      setExpenses(response.data);
    } catch (error) {
      if (axios.isAxiosError(error)) {
        const detail = error.response?.data?.detail;
        setErrorMessage(typeof detail === 'string' ? detail : 'Could not load expenses.');
      } else {
        setErrorMessage('Could not load expenses.');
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
    fetchExpenses('loading');
  }, [fetchExpenses]);

  useEffect(() => {
    if (!expenses.length) {
      return;
    }
    listAnim.setValue(0);
    Animated.timing(listAnim, {
      toValue: 1,
      duration: 260,
      useNativeDriver: true,
    }).start();
  }, [expenses, listAnim]);

  function openCreateExpense() {
    router.push({ pathname: '/expense-form', params: { mode: 'create' } });
  }

  function openEditExpense(expenseId: number) {
    router.push({
      pathname: '/expense-form',
      params: { mode: 'edit', expenseId: String(expenseId) },
    });
  }

  async function deleteExpense(expenseId: number) {
    setErrorMessage('');
    setSuccessMessage('');
    try {
      await api.delete(`/expenses/${expenseId}/`);
      setExpenses((prev) => prev.filter((expense) => expense.id !== expenseId));
      setSuccessMessage('Expense deleted successfully.');
    } catch (error) {
      if (axios.isAxiosError(error)) {
        const detail = error.response?.data?.detail;
        setErrorMessage(typeof detail === 'string' ? detail : 'Could not delete expense.');
      } else {
        setErrorMessage('Could not delete expense.');
      }
    }
  }

  function confirmDelete(expenseId: number) {
    Alert.alert('Delete expense', 'Are you sure you want to delete this expense?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => void deleteExpense(expenseId) },
    ]);
  }

  const emptyText = useMemo(() => 'No expenses yet. Add your first expense.', []);

  if (isLoading) {
    return (
      <AppScreen>
        <LoadingState message="Loading expenses..." />
      </AppScreen>
    );
  }

  if (errorMessage && !expenses.length) {
    return (
      <AppScreen>
        <ErrorState title="Could not load expenses" message={errorMessage} onRetry={() => fetchExpenses('loading')} />
      </AppScreen>
    );
  }

  return (
    <AppScreen padded={false}>
      <FlatList
        data={expenses}
        keyExtractor={(item) => String(item.id)}
        refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={() => fetchExpenses('refresh')} />}
        contentContainerStyle={expenses.length ? styles.listContent : styles.emptyContent}
        ListHeaderComponent={
          <View style={styles.headerWrap}>
            <View style={styles.headerRow}>
              <View>
                <AppText variant="title">Expenses</AppText>
                <AppText muted>Track daily operational spending</AppText>
              </View>
              <AppButton mode="contained" onPress={openCreateExpense}>
                Add Expense
              </AppButton>
            </View>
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
          </View>
        }
        ListEmptyComponent={<EmptyState title="No Expenses" message={emptyText} />}
        renderItem={({ item }) => (
          <Animated.View
            style={{
              opacity: listAnim,
              transform: [
                {
                  translateY: listAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [6, 0],
                  }),
                },
              ],
            }}
          >
            <AppCard style={styles.expenseCard}>
              <View style={styles.cardTopRow}>
                <AppText variant="subtitle" style={styles.cardTitle}>
                  {item.title}
                </AppText>
                <AppText style={styles.cardAmount}>{formatMoney(item.amount)}</AppText>
              </View>
              <AppText muted style={styles.cardDate}>
                {item.expense_date}
              </AppText>
              {item.note ? <AppText style={styles.cardNote}>{item.note}</AppText> : null}
              <View style={styles.actionsRow}>
                <Pressable style={styles.actionChip} onPress={() => openEditExpense(item.id)}>
                  <AppIcon name="edit" size="sm" color={tokens.colors.primaryDark} />
                  <AppText style={styles.actionChipText}>Edit</AppText>
                </Pressable>
                <Pressable style={styles.deleteChip} onPress={() => confirmDelete(item.id)}>
                  <AppIcon name="delete" size="sm" color={tokens.colors.error} />
                  <AppText style={styles.deleteChipText}>Delete</AppText>
                </Pressable>
              </View>
            </AppCard>
          </Animated.View>
        )}
      />
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  headerWrap: {
    paddingHorizontal: tokens.spacing.lg,
    paddingTop: tokens.spacing.lg,
    paddingBottom: tokens.spacing.sm,
  },
  headerRow: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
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
  listContent: {
    paddingBottom: tokens.spacing.xl,
  },
  emptyContent: {
    flexGrow: 1,
    paddingBottom: tokens.spacing.xl,
  },
  expenseCard: {
    marginBottom: tokens.spacing.sm,
    marginHorizontal: tokens.spacing.lg,
  },
  cardTopRow: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: tokens.spacing.sm,
  },
  cardTitle: {
    flex: 1,
  },
  cardAmount: {
    fontWeight: '800',
  },
  cardDate: {
    fontSize: tokens.typography.sizeSm,
    marginTop: tokens.spacing.xs,
  },
  cardNote: {
    marginTop: tokens.spacing.sm,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: tokens.spacing.sm,
    marginTop: tokens.spacing.sm,
  },
  actionChip: {
    alignItems: 'center',
    backgroundColor: '#EAF1FF',
    borderColor: '#C9DAFF',
    borderRadius: tokens.radii.md,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 4,
    paddingHorizontal: tokens.spacing.sm,
    paddingVertical: tokens.spacing.xs,
  },
  actionChipText: {
    color: tokens.colors.primaryDark,
    fontSize: tokens.typography.sizeSm,
    fontWeight: '700',
  },
  deleteChip: {
    alignItems: 'center',
    backgroundColor: '#FFF1F0',
    borderColor: '#F3C8C5',
    borderRadius: tokens.radii.md,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 4,
    paddingHorizontal: tokens.spacing.sm,
    paddingVertical: tokens.spacing.xs,
  },
  deleteChipText: {
    color: tokens.colors.error,
    fontSize: tokens.typography.sizeSm,
    fontWeight: '700',
  },
});

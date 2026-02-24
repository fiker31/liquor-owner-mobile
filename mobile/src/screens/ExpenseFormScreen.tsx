import axios from 'axios';
import { useCallback, useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';

import {
  AppButton,
  AppCard,
  AppInput,
  AppScreen,
  AppText,
  ErrorState,
  LoadingState,
} from '../components/ui';
import { api } from '../services/api';
import { tokens } from '../theme/tokens';
import { AppIcon } from '../ui/icons';

type ExpenseFormScreenProps = {
  mode: 'create' | 'edit';
  expenseId?: string;
};

type ExpenseDetail = {
  id: number;
  title: string;
  amount: string | number;
  note: string;
  expense_date: string;
};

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

export default function ExpenseFormScreen({ mode, expenseId }: ExpenseFormScreenProps) {
  const router = useRouter();
  const isEdit = mode === 'edit' && !!expenseId;

  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [expenseDate, setExpenseDate] = useState('');

  const [isInitialLoading, setIsInitialLoading] = useState(isEdit);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const loadExpense = useCallback(async () => {
    if (!isEdit || !expenseId) {
      setIsInitialLoading(false);
      return;
    }

    setIsInitialLoading(true);
    setErrorMessage('');
    try {
      const response = await api.get<ExpenseDetail>(`/expenses/${expenseId}/`);
      const expense = response.data;
      setTitle(expense.title ?? '');
      setAmount(String(expense.amount ?? ''));
      setNote(expense.note ?? '');
      setExpenseDate(expense.expense_date ?? '');
    } catch (error) {
      if (axios.isAxiosError(error)) {
        const detail = error.response?.data?.detail;
        setErrorMessage(typeof detail === 'string' ? detail : 'Could not load expense.');
      } else {
        setErrorMessage('Could not load expense.');
      }
    } finally {
      setIsInitialLoading(false);
    }
  }, [isEdit, expenseId]);

  useEffect(() => {
    loadExpense();
  }, [loadExpense]);

  function validateForm(): string | null {
    if (!title.trim()) {
      return 'Title is required.';
    }

    if (!amount.trim()) {
      return 'Amount is required.';
    }

    const parsedAmount = Number(amount);
    if (Number.isNaN(parsedAmount) || parsedAmount <= 0) {
      return 'Amount must be greater than 0.';
    }

    if (!expenseDate.trim()) {
      return 'Expense date is required.';
    }

    if (!isValidDateInput(expenseDate.trim())) {
      return 'Expense date must be in YYYY-MM-DD format.';
    }

    return null;
  }

  function readError(error: unknown): string {
    if (!axios.isAxiosError(error)) {
      return 'Unexpected error while saving expense.';
    }

    const data = error.response?.data;
    if (!data) {
      return 'Could not reach server.';
    }

    if (typeof data.detail === 'string') {
      return data.detail;
    }

    if (typeof data === 'object') {
      const firstValue = Object.values(data)[0];
      if (Array.isArray(firstValue) && firstValue.length > 0) {
        return String(firstValue[0]);
      }
      if (typeof firstValue === 'string') {
        return firstValue;
      }
    }

    return 'Could not save expense. Please check your inputs.';
  }

  async function handleSubmit() {
    setErrorMessage('');
    setSuccessMessage('');

    const validationError = validateForm();
    if (validationError) {
      setErrorMessage(validationError);
      return;
    }

    const payload = {
      title: title.trim(),
      amount: Number(amount).toFixed(2),
      note: note.trim(),
      expense_date: expenseDate.trim(),
    };

    setIsSubmitting(true);
    try {
      if (isEdit && expenseId) {
        await api.patch(`/expenses/${expenseId}/`, payload);
        setSuccessMessage('Expense updated successfully.');
      } else {
        await api.post('/expenses/', payload);
        setSuccessMessage('Expense added successfully.');
      }

      setTimeout(() => {
        router.back();
      }, 450);
    } catch (error) {
      setErrorMessage(readError(error));
    } finally {
      setIsSubmitting(false);
    }
  }

  if (isInitialLoading) {
    return (
      <AppScreen>
        <LoadingState message="Loading expense..." />
      </AppScreen>
    );
  }

  if (errorMessage && isEdit && !title && !amount) {
    return (
      <AppScreen>
        <ErrorState
          title="Could not load expense"
          message={errorMessage}
          onRetry={() => {
            if (router.canGoBack()) {
              router.back();
              return;
            }
            router.replace({ pathname: '/', params: { tab: 'Expenses' } });
          }}
          retryLabel="Back To Expenses"
        />
      </AppScreen>
    );
  }

  return (
    <AppScreen scrollable>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.headerRow}>
          <View>
            <AppText variant="title">{isEdit ? 'Edit Expense' : 'Add Expense'}</AppText>
            <AppText muted>{isEdit ? `Editing #${expenseId}` : 'Record a new expense entry'}</AppText>
          </View>
          <View style={styles.headerIcon}>
            <AppIcon name={isEdit ? 'edit' : 'add'} size="lg" color={tokens.colors.primary} />
          </View>
        </View>

        <AppCard style={styles.sectionCard}>
          <View style={styles.sectionTitleRow}>
            <AppIcon name="expenses" size="sm" color={tokens.colors.primary} />
            <AppText variant="subtitle">Expense Details</AppText>
          </View>
          <AppInput label="Title *" onChangeText={setTitle} placeholder="Expense title" value={title} />
          <AppInput
            keyboardType="decimal-pad"
            label="Amount *"
            onChangeText={setAmount}
            placeholder="0.00"
            value={amount}
          />
          <AppInput
            autoCapitalize="none"
            label="Expense Date *"
            onChangeText={setExpenseDate}
            placeholder="YYYY-MM-DD"
            value={expenseDate}
          />
          <AppInput
            label="Note (optional)"
            multiline
            onChangeText={setNote}
            placeholder="Add note"
            style={styles.noteInput}
            value={note}
          />
        </AppCard>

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

        <AppButton mode="contained" onPress={handleSubmit} disabled={isSubmitting} loading={isSubmitting}>
          {isEdit ? 'Save Changes' : 'Add Expense'}
        </AppButton>
      </KeyboardAvoidingView>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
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
  noteInput: {
    minHeight: 84,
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
});

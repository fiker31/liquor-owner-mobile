import axios from 'axios';
import { useCallback, useEffect, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';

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

type AuditLogItem = {
  id: number;
  action: string;
  entity_type: string;
  entity_id: number | null;
  description: string;
  created_at: string;
};

type AuditLogResponse = {
  count: number;
  page: number;
  limit: number;
  results: AuditLogItem[];
};

function formatDateTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }
  return date.toLocaleString();
}

export default function AuditLogScreen() {
  const [items, setItems] = useState<AuditLogItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const [actionFilter, setActionFilter] = useState('');
  const [entityTypeFilter, setEntityTypeFilter] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const [activeAction, setActiveAction] = useState('');
  const [activeEntityType, setActiveEntityType] = useState('');
  const [activeStartDate, setActiveStartDate] = useState('');
  const [activeEndDate, setActiveEndDate] = useState('');

  const fetchLogs = useCallback(async (mode: 'loading' | 'refresh' = 'loading') => {
    if (mode === 'loading') {
      setIsLoading(true);
    } else {
      setIsRefreshing(true);
    }

    setErrorMessage('');
    try {
      const params: Record<string, string | number> = { page: 1, limit: 50 };
      if (activeAction.trim()) {
        params.action = activeAction.trim();
      }
      if (activeEntityType.trim()) {
        params.entity_type = activeEntityType.trim();
      }
      if (activeStartDate.trim()) {
        params.start_date = activeStartDate.trim();
      }
      if (activeEndDate.trim()) {
        params.end_date = activeEndDate.trim();
      }

      const response = await api.get<AuditLogResponse>('/audit-logs/', { params });
      setItems(response.data.results);
    } catch (error) {
      if (axios.isAxiosError(error)) {
        const detail = error.response?.data?.detail;
        setErrorMessage(typeof detail === 'string' ? detail : 'Could not load audit logs.');
      } else {
        setErrorMessage('Could not load audit logs.');
      }
    } finally {
      if (mode === 'loading') {
        setIsLoading(false);
      } else {
        setIsRefreshing(false);
      }
    }
  }, [activeAction, activeEntityType, activeStartDate, activeEndDate]);

  useEffect(() => {
    fetchLogs('loading');
  }, [fetchLogs]);

  function applyFilters() {
    setActiveAction(actionFilter);
    setActiveEntityType(entityTypeFilter);
    setActiveStartDate(startDate);
    setActiveEndDate(endDate);
  }

  function clearFilters() {
    setActionFilter('');
    setEntityTypeFilter('');
    setStartDate('');
    setEndDate('');
    setActiveAction('');
    setActiveEntityType('');
    setActiveStartDate('');
    setActiveEndDate('');
  }

  function clearFiltersAndRetry() {
    setActionFilter('');
    setEntityTypeFilter('');
    setStartDate('');
    setEndDate('');
    setActiveAction('');
    setActiveEntityType('');
    setActiveStartDate('');
    setActiveEndDate('');
    setErrorMessage('');
    void fetchLogs('loading');
  }

  if (isLoading) {
    return (
      <AppScreen>
        <LoadingState message="Loading audit logs..." />
      </AppScreen>
    );
  }

  if (errorMessage && !items.length) {
    return (
      <AppScreen>
        <ErrorState
          title="Could not load audit logs"
          message={errorMessage}
          onRetry={clearFiltersAndRetry}
          retryLabel="Clear Filters & Retry"
        />
      </AppScreen>
    );
  }

  return (
    <AppScreen padded={false}>
      <FlatList
        data={items}
        keyExtractor={(item) => String(item.id)}
        refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={() => fetchLogs('refresh')} />}
        contentContainerStyle={items.length ? styles.listContent : styles.emptyContent}
        ListHeaderComponent={
          <View style={styles.headerWrap}>
            <View style={styles.titleRow}>
              <View>
                <AppText variant="title">Audit Logs</AppText>
                <AppText muted>Review key owner actions and changes</AppText>
              </View>
            </View>

            <AppCard style={styles.filtersCard}>
              <View style={styles.filtersTitleRow}>
                <AppIcon name="audit" size="sm" color={tokens.colors.primary} />
                <AppText variant="subtitle">Filters</AppText>
              </View>
              <AppInput
                autoCapitalize="characters"
                onChangeText={setActionFilter}
                placeholder="Action (e.g. SALE_CREATED)"
                value={actionFilter}
              />
              <AppInput
                onChangeText={setEntityTypeFilter}
                placeholder="Entity type (e.g. Sale)"
                value={entityTypeFilter}
              />
              <AppInput
                autoCapitalize="none"
                onChangeText={setStartDate}
                placeholder="Start date (YYYY-MM-DD)"
                value={startDate}
              />
              <AppInput
                autoCapitalize="none"
                onChangeText={setEndDate}
                placeholder="End date (YYYY-MM-DD)"
                value={endDate}
              />

              <View style={styles.filterButtonsRow}>
                <AppButton mode="contained" onPress={applyFilters} style={styles.filterButton}>
                  Apply
                </AppButton>
                <AppButton mode="outlined" onPress={clearFilters} style={styles.filterButton}>
                  Clear
                </AppButton>
              </View>
            </AppCard>

            {errorMessage ? (
              <View style={styles.errorBox}>
                <AppIcon name="warning" size="sm" color={tokens.colors.error} />
                <AppText style={styles.errorText}>{errorMessage}</AppText>
              </View>
            ) : null}
          </View>
        }
        ListEmptyComponent={<EmptyState title="No Audit Logs" message="No entries found for current filters." />}
        renderItem={({ item }) => (
          <AppCard style={styles.card}>
            <AppText variant="subtitle">{item.action}</AppText>
            <AppText muted style={styles.metaText}>
              {item.entity_type}
              {item.entity_id ? ` #${item.entity_id}` : ''}
            </AppText>
            <AppText style={styles.descText}>{item.description}</AppText>
            <AppText muted style={styles.timeText}>
              {formatDateTime(item.created_at)}
            </AppText>
          </AppCard>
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
  filterButtonsRow: {
    flexDirection: 'row',
    gap: tokens.spacing.sm,
    marginTop: tokens.spacing.xs,
  },
  filterButton: {
    flex: 1,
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
    paddingBottom: tokens.spacing.xl,
  },
  emptyContent: {
    flexGrow: 1,
    paddingBottom: tokens.spacing.xl,
  },
  card: {
    marginBottom: tokens.spacing.sm,
    marginHorizontal: tokens.spacing.lg,
  },
  metaText: {
    fontSize: tokens.typography.sizeSm,
    marginTop: 2,
  },
  descText: {
    marginTop: tokens.spacing.sm,
  },
  timeText: {
    fontSize: tokens.typography.sizeSm,
    marginTop: tokens.spacing.sm,
  },
});

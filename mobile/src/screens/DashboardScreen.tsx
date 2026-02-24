import axios from 'axios';
import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { useNavigation, type NavigationProp } from '@react-navigation/native';
import {
  Animated,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';

import {
  AppCard,
  AppScreen,
  AppText,
  EmptyState,
  ErrorState,
} from '../components/ui';
import { api } from '../services/api';
import { tokens } from '../theme/tokens';
import type { RootTabParamList } from '../types/navigation';
import { AppIcon } from '../ui/icons';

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
  const cardAnim = useRef(new Animated.Value(0)).current;
  const listAnim = useRef(new Animated.Value(0)).current;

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

  useEffect(() => {
    if (!summary) {
      return;
    }

    cardAnim.setValue(0);
    listAnim.setValue(0);

    Animated.sequence([
      Animated.timing(cardAnim, {
        toValue: 1,
        duration: 280,
        useNativeDriver: true,
      }),
      Animated.timing(listAnim, {
        toValue: 1,
        duration: 280,
        useNativeDriver: true,
      }),
    ]).start();
  }, [summary, cardAnim, listAnim]);

  if (isLoading) {
    return <DashboardSkeleton />;
  }

  if (errorMessage && !summary) {
    return (
      <AppScreen>
        <ErrorState
          title="Could not load dashboard"
          message={errorMessage}
          onRetry={() => fetchSummary('refresh')}
        />
      </AppScreen>
    );
  }

  return (
    <AppScreen padded={false}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl refreshing={isRefreshing} onRefresh={() => fetchSummary('refresh')} />
        }
      >
        <View style={styles.headerRow}>
          <View>
            <AppText variant="title">Dashboard</AppText>
            <AppText muted>Owner operations overview</AppText>
          </View>
          <View style={styles.headerIcon}>
            <AppIcon name="dashboard" size="lg" color={tokens.colors.primary} />
          </View>
        </View>

        {errorMessage ? (
          <View style={styles.inlineErrorBox}>
            <AppIcon name="warning" size="sm" color={tokens.colors.error} />
            <AppText style={styles.inlineErrorText}>{errorMessage}</AppText>
          </View>
        ) : null}

        <Animated.View
          style={[
            styles.cardsRow,
            {
              opacity: cardAnim,
              transform: [
                {
                  translateY: cardAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [10, 0],
                  }),
                },
              ],
            },
          ]}
        >
          <SummaryCard
            icon="newSale"
            label="Today Sales Total"
            tone="primary"
            value={toMoney(summary?.today_sales_total ?? 0)}
          />
          <SummaryCard
            icon="salesHistory"
            label="Sales Count"
            tone="neutral"
            value={String(summary?.today_sales_count ?? 0)}
          />
          <SummaryCard
            icon="warning"
            label="Low Stock Count"
            tone="warning"
            value={String(summary?.low_stock_count ?? 0)}
          />
        </Animated.View>

        <AppCard style={styles.quickActionsCard}>
          <AppText variant="subtitle">Quick Actions</AppText>
          <View style={styles.quickActionsRow}>
            <QuickActionChip
              icon="products"
              label="Products"
              onPress={() => navigation.navigate('Products')}
            />
            <QuickActionChip
              icon="inventory"
              label="Inventory"
              onPress={() => navigation.navigate('Inventory')}
            />
            <QuickActionChip
              icon="newSale"
              label="New Sale"
              onPress={() => navigation.navigate('New Sale')}
            />
            <QuickActionChip
              icon="salesHistory"
              label="Sales History"
              onPress={() => navigation.navigate('Sales History')}
            />
            <QuickActionChip
              icon="reports"
              label="Reports"
              onPress={() => navigation.navigate('Reports')}
            />
          </View>
        </AppCard>

        <Animated.View
          style={{
            opacity: listAnim,
            transform: [
              {
                translateY: listAnim.interpolate({
                  inputRange: [0, 1],
                  outputRange: [12, 0],
                }),
              },
            ],
          }}
        >
          <SectionCard
            icon="salesHistory"
            title="Recent Sales"
            emptyMessage="No recent sales."
            items={summary?.recent_sales ?? []}
            renderItem={(sale) => (
              <ListRow
                icon="newSale"
                key={sale.id}
                subtitle={sale.payment_method ? sale.payment_method : 'No payment method'}
                title={`Sale #${sale.id}`}
                value={toMoney(sale.total_amount)}
              />
            )}
          />

          <SectionCard
            icon="inventory"
            title="Recent Stock Movements"
            emptyMessage="No recent stock movements."
            items={summary?.recent_stock_movements ?? []}
            renderItem={(movement) => (
              <ListRow
                icon={movement.quantity > 0 ? 'success' : 'warning'}
                key={movement.id}
                subtitle={`${movement.movement_type} | Qty ${movement.quantity}`}
                title={movement.product_name}
              />
            )}
          />
        </Animated.View>
      </ScrollView>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: tokens.colors.background,
  },
  content: {
    padding: tokens.spacing.lg,
    paddingBottom: tokens.spacing.xxl,
  },
  headerRow: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: tokens.spacing.lg,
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
  inlineErrorBox: {
    alignItems: 'center',
    backgroundColor: '#FFF1F0',
    borderColor: '#F3C8C5',
    borderRadius: tokens.radii.md,
    borderWidth: 1,
    flexDirection: 'row',
    gap: tokens.spacing.sm,
    marginBottom: tokens.spacing.md,
    padding: tokens.spacing.sm,
  },
  inlineErrorText: {
    color: tokens.colors.error,
    flex: 1,
    fontSize: tokens.typography.sizeSm,
  },
  cardsRow: {
    gap: tokens.spacing.sm,
    marginBottom: tokens.spacing.lg,
  },
  quickActionsCard: {
    marginBottom: tokens.spacing.lg,
  },
  quickActionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: tokens.spacing.sm,
  },
});

type SummaryCardProps = {
  icon: 'newSale' | 'salesHistory' | 'warning';
  label: string;
  value: string;
  tone: 'primary' | 'neutral' | 'warning';
};

function SummaryCard({ icon, label, value, tone }: SummaryCardProps) {
  const isPrimary = tone === 'primary';
  const isWarning = tone === 'warning';

  return (
    <AppCard>
      <View
        style={[
          summaryStyles.iconWrap,
          isPrimary && summaryStyles.iconWrapPrimary,
          isWarning && summaryStyles.iconWrapWarning,
        ]}
      >
        <AppIcon
          name={icon}
          size="sm"
          color={isPrimary ? '#FFFFFF' : isWarning ? tokens.colors.warning : tokens.colors.primary}
        />
      </View>
      <AppText muted style={summaryStyles.label}>
        {label}
      </AppText>
      <AppText variant="subtitle" style={summaryStyles.value}>
        {value}
      </AppText>
    </AppCard>
  );
}

const summaryStyles = StyleSheet.create({
  iconWrap: {
    alignItems: 'center',
    backgroundColor: tokens.colors.surfaceMuted,
    borderRadius: tokens.radii.pill,
    height: 30,
    justifyContent: 'center',
    marginBottom: tokens.spacing.sm,
    width: 30,
  },
  iconWrapPrimary: {
    backgroundColor: tokens.colors.primary,
  },
  iconWrapWarning: {
    backgroundColor: '#FFF3E3',
  },
  label: {
    fontSize: tokens.typography.sizeSm,
    marginBottom: tokens.spacing.xs,
  },
  value: {
    fontSize: 26,
  },
});

type QuickActionChipProps = {
  icon: 'products' | 'inventory' | 'newSale' | 'salesHistory' | 'reports';
  label: string;
  onPress: () => void;
};

function QuickActionChip({ icon, label, onPress }: QuickActionChipProps) {
  return (
    <Pressable onPress={onPress} style={chipStyles.chip}>
      <AppIcon color={tokens.colors.primaryDark} name={icon} size="sm" />
      <AppText style={chipStyles.label}>{label}</AppText>
    </Pressable>
  );
}

const chipStyles = StyleSheet.create({
  chip: {
    alignItems: 'center',
    backgroundColor: '#EAF1FF',
    borderColor: '#C9DAFF',
    borderRadius: tokens.radii.md,
    borderWidth: 1,
    flexDirection: 'row',
    gap: tokens.spacing.sm,
    paddingHorizontal: tokens.spacing.md,
    paddingVertical: tokens.spacing.sm,
  },
  label: {
    color: tokens.colors.primaryDark,
    fontSize: tokens.typography.sizeSm,
    fontWeight: '600',
  },
});

type SectionCardProps<T> = {
  icon: 'salesHistory' | 'inventory';
  title: string;
  emptyMessage: string;
  items: T[];
  renderItem: (item: T) => ReactNode;
};

function SectionCard<T>({ icon, title, emptyMessage, items, renderItem }: SectionCardProps<T>) {
  return (
    <AppCard style={{ marginBottom: tokens.spacing.md }}>
      <View style={sectionStyles.header}>
        <AppIcon color={tokens.colors.primary} name={icon} size="sm" />
        <AppText variant="subtitle">{title}</AppText>
      </View>
      {items.length ? (
        items.map((item) => renderItem(item))
      ) : (
        <EmptyState message={emptyMessage} title="No data yet" />
      )}
    </AppCard>
  );
}

const sectionStyles = StyleSheet.create({
  header: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: tokens.spacing.sm,
    marginBottom: tokens.spacing.sm,
  },
});

type ListRowProps = {
  icon: 'newSale' | 'success' | 'warning';
  title: string;
  subtitle: string;
  value?: string;
};

function ListRow({ icon, title, subtitle, value }: ListRowProps) {
  return (
    <View style={rowStyles.row}>
      <View style={rowStyles.left}>
        <View style={rowStyles.iconWrap}>
          <AppIcon
            color={icon === 'warning' ? tokens.colors.warning : tokens.colors.primary}
            name={icon}
            size="sm"
          />
        </View>
        <View style={rowStyles.textCol}>
          <AppText>{title}</AppText>
          <AppText muted style={rowStyles.subtitle}>
            {subtitle}
          </AppText>
        </View>
      </View>
      {value ? <AppText style={rowStyles.value}>{value}</AppText> : null}
    </View>
  );
}

const rowStyles = StyleSheet.create({
  row: {
    alignItems: 'center',
    borderBottomColor: '#ECF1F8',
    borderBottomWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: tokens.spacing.sm,
  },
  left: {
    alignItems: 'center',
    flexDirection: 'row',
    flex: 1,
    gap: tokens.spacing.sm,
    marginRight: tokens.spacing.sm,
  },
  iconWrap: {
    alignItems: 'center',
    backgroundColor: tokens.colors.surfaceMuted,
    borderRadius: tokens.radii.pill,
    height: 30,
    justifyContent: 'center',
    width: 30,
  },
  textCol: {
    flex: 1,
  },
  subtitle: {
    fontSize: tokens.typography.sizeSm,
  },
  value: {
    fontWeight: '700',
  },
});

function DashboardSkeleton() {
  return (
    <AppScreen>
      <View style={skeletonStyles.header} />
      <View style={skeletonStyles.card} />
      <View style={skeletonStyles.card} />
      <View style={skeletonStyles.card} />
      <View style={skeletonStyles.section} />
      <View style={skeletonStyles.section} />
    </AppScreen>
  );
}

const skeletonStyles = StyleSheet.create({
  header: {
    backgroundColor: '#E8EEF7',
    borderRadius: tokens.radii.md,
    height: 52,
    marginBottom: tokens.spacing.lg,
    width: '65%',
  },
  card: {
    backgroundColor: '#E8EEF7',
    borderRadius: tokens.radii.lg,
    height: 96,
    marginBottom: tokens.spacing.sm,
    width: '100%',
  },
  section: {
    backgroundColor: '#E8EEF7',
    borderRadius: tokens.radii.lg,
    height: 180,
    marginBottom: tokens.spacing.sm,
    width: '100%',
  },
});

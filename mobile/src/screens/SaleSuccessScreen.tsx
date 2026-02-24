import { useMemo, useRef, useEffect } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';

import { AppButton, AppCard, AppScreen, AppText, EmptyState } from '../components/ui';
import { tokens } from '../theme/tokens';
import { AppIcon } from '../ui/icons';

type SoldItem = {
  product_id?: number;
  product_name?: string;
  quantity: number;
  unit_price: string | number;
  line_total: string | number;
};

type SaleSuccessScreenProps = {
  saleId?: string;
  createdAt?: string;
  paymentMethod?: string;
  paymentAmount?: string;
  totalAmount?: string;
  itemsJson?: string;
};

function toMoney(value: string | number | undefined): string {
  const amount = typeof value === 'string' ? Number(value) : value ?? 0;
  if (Number.isNaN(amount)) {
    return '$0.00';
  }
  return `$${amount.toFixed(2)}`;
}

function toDateTime(value?: string): string {
  if (!value) {
    return '-';
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }
  return date.toLocaleString();
}

export default function SaleSuccessScreen({
  saleId,
  createdAt,
  paymentMethod,
  paymentAmount,
  totalAmount,
  itemsJson,
}: SaleSuccessScreenProps) {
  const router = useRouter();
  const enterAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(enterAnim, {
      toValue: 1,
      duration: 260,
      useNativeDriver: true,
    }).start();
  }, [enterAnim]);

  const items = useMemo<SoldItem[]>(() => {
    if (!itemsJson) {
      return [];
    }
    try {
      const parsed = JSON.parse(itemsJson);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }, [itemsJson]);

  return (
    <AppScreen scrollable>
      <Animated.View
        style={{
          opacity: enterAnim,
          transform: [
            {
              translateY: enterAnim.interpolate({
                inputRange: [0, 1],
                outputRange: [8, 0],
              }),
            },
          ],
        }}
      >
        <View style={styles.header}>
          <View style={styles.badge}>
            <AppIcon name="success" size="sm" color={tokens.colors.success} />
            <AppText style={styles.badgeText}>Sale Completed</AppText>
          </View>
          <AppText muted>Receipt Summary</AppText>
        </View>

        <AppCard style={styles.sectionCard}>
          <InfoRow label="Sale ID" value={saleId ?? '-'} />
          <InfoRow label="Date/Time" value={toDateTime(createdAt)} />
          <InfoRow
            label="Payment Method"
            value={paymentMethod ? paymentMethod.toUpperCase() : '-'}
          />
          <InfoRow label="Payment Amount" value={toMoney(paymentAmount)} />
          <View style={styles.totalRow}>
            <AppText muted>Total Amount</AppText>
            <AppText style={styles.totalValue}>{toMoney(totalAmount)}</AppText>
          </View>
        </AppCard>

        <AppCard style={styles.sectionCard}>
          <View style={styles.itemsHeader}>
            <AppIcon name="products" size="sm" color={tokens.colors.primary} />
            <AppText variant="subtitle">Sold Items</AppText>
          </View>
          {items.length ? (
            items.map((item, index) => (
              <View key={`${item.product_id ?? index}-${index}`} style={styles.itemRow}>
                <AppText>{item.product_name ?? `Item ${index + 1}`}</AppText>
                <AppText muted style={styles.itemMeta}>
                  {item.quantity} x {toMoney(item.unit_price)}
                </AppText>
                <AppText style={styles.itemTotal}>{toMoney(item.line_total)}</AppText>
              </View>
            ))
          ) : (
            <EmptyState title="No Line Items" message="No line items returned for this sale." />
          )}
        </AppCard>

        <View style={styles.actions}>
          <AppButton mode="contained" onPress={() => router.replace({ pathname: '/', params: { tab: 'New Sale' } })}>
            New Sale
          </AppButton>
          <AppButton mode="outlined" onPress={() => router.replace({ pathname: '/', params: { tab: 'Sales History' } })}>
            View Sales History
          </AppButton>
        </View>
      </Animated.View>
    </AppScreen>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.infoRow}>
      <AppText muted>{label}</AppText>
      <AppText style={styles.infoValue}>{value}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    marginBottom: tokens.spacing.md,
  },
  badge: {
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
    alignSelf: 'flex-start',
  },
  badgeText: {
    color: tokens.colors.success,
    fontWeight: '700',
  },
  sectionCard: {
    marginBottom: tokens.spacing.md,
  },
  infoRow: {
    alignItems: 'center',
    borderBottomColor: '#ECF1F8',
    borderBottomWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: tokens.spacing.sm,
  },
  infoValue: {
    flex: 1,
    marginLeft: tokens.spacing.sm,
    textAlign: 'right',
  },
  totalRow: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: tokens.spacing.sm,
  },
  totalValue: {
    fontSize: 24,
    fontWeight: '800',
  },
  itemsHeader: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: tokens.spacing.sm,
    marginBottom: tokens.spacing.sm,
  },
  itemRow: {
    borderBottomColor: '#ECF1F8',
    borderBottomWidth: 1,
    paddingVertical: tokens.spacing.sm,
  },
  itemMeta: {
    fontSize: tokens.typography.sizeSm,
    marginTop: 2,
  },
  itemTotal: {
    fontWeight: '700',
    marginTop: 2,
  },
  actions: {
    gap: tokens.spacing.sm,
    marginBottom: tokens.spacing.lg,
  },
});

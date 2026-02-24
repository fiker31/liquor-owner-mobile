import type { PropsWithChildren } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import { StyleSheet, View } from 'react-native';
import { Card } from 'react-native-paper';

import { tokens } from '@/src/theme/tokens';

type AppCardProps = PropsWithChildren<{
  style?: StyleProp<ViewStyle>;
}>;

export default function AppCard({ children, style }: AppCardProps) {
  return (
    <Card style={[styles.card, style]}>
      <View style={styles.content}>{children}</View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: tokens.colors.surface,
    borderRadius: tokens.radii.lg,
    ...tokens.shadows.card,
  },
  content: {
    padding: tokens.spacing.lg,
  },
});

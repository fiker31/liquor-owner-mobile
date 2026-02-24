import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { AppIcon } from '@/src/ui/icons';

import { tokens } from '../theme/tokens';
import { AppText } from './ui';

type AppStartupLoadingScreenProps = {
  message?: string;
};

export default function AppStartupLoadingScreen({
  message = 'Preparing your workspace...',
}: AppStartupLoadingScreenProps) {
  return (
    <View style={styles.container}>
      <View style={styles.logoBadge}>
        <AppIcon name="dashboard" size="lg" color={tokens.colors.primary} />
      </View>
      <AppText variant="subtitle" style={styles.title}>
        Liquor Owner
      </AppText>
      <AppText muted style={styles.message}>
        {message}
      </AppText>
      <ActivityIndicator size="small" color={tokens.colors.primary} style={styles.spinner} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    backgroundColor: tokens.colors.background,
    flex: 1,
    justifyContent: 'center',
    padding: tokens.spacing.xxl,
  },
  logoBadge: {
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderColor: tokens.colors.border,
    borderRadius: tokens.radii.pill,
    borderWidth: 1,
    height: 68,
    justifyContent: 'center',
    width: 68,
    ...tokens.shadows.card,
  },
  title: {
    marginTop: tokens.spacing.lg,
  },
  message: {
    marginTop: tokens.spacing.sm,
  },
  spinner: {
    marginTop: tokens.spacing.xl,
  },
});

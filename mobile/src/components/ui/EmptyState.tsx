import { StyleSheet, View } from 'react-native';

import { tokens } from '@/src/theme/tokens';

import AppText from './AppText';

type EmptyStateProps = {
  title?: string;
  message?: string;
};

export default function EmptyState({
  title = 'Nothing here yet',
  message = 'There is no data to show right now.',
}: EmptyStateProps) {
  return (
    <View style={styles.container}>
      <AppText variant="subtitle">{title}</AppText>
      <AppText muted style={styles.message}>
        {message}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: tokens.spacing.xl,
  },
  message: {
    marginTop: tokens.spacing.sm,
    textAlign: 'center',
  },
});

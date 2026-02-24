import { StyleSheet, View } from 'react-native';

import { tokens } from '@/src/theme/tokens';

import AppButton from './AppButton';
import AppText from './AppText';

type ErrorStateProps = {
  title?: string;
  message?: string;
  onRetry?: () => void;
  retryLabel?: string;
};

export default function ErrorState({
  title = 'Something went wrong',
  message = 'Please try again.',
  onRetry,
  retryLabel = 'Try Again',
}: ErrorStateProps) {
  return (
    <View style={styles.container}>
      <AppText variant="subtitle" style={styles.title}>
        {title}
      </AppText>
      <AppText muted style={styles.message}>
        {message}
      </AppText>
      {onRetry ? (
        <AppButton mode="outlined" onPress={onRetry} style={styles.button}>
          {retryLabel}
        </AppButton>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: tokens.spacing.xl,
  },
  title: {
    color: tokens.colors.error,
  },
  message: {
    marginTop: tokens.spacing.sm,
    textAlign: 'center',
  },
  button: {
    marginTop: tokens.spacing.lg,
  },
});

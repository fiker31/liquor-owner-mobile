import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { tokens } from '@/src/theme/tokens';

import AppText from './AppText';

type LoadingStateProps = {
  message?: string;
};

export default function LoadingState({ message = 'Loading...' }: LoadingStateProps) {
  return (
    <View style={styles.container}>
      <ActivityIndicator color={tokens.colors.primary} />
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
  },
});

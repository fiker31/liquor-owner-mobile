import type { PropsWithChildren } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { tokens } from '@/src/theme/tokens';

type AppScreenProps = PropsWithChildren<{
  scrollable?: boolean;
  padded?: boolean;
}>;

export default function AppScreen({ children, scrollable = false, padded = true }: AppScreenProps) {
  const content = (
    <View style={[styles.content, !padded && styles.noPadding]}>{children}</View>
  );

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'right', 'bottom', 'left']}>
      {scrollable ? <ScrollView contentContainerStyle={styles.scrollContent}>{content}</ScrollView> : content}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: tokens.colors.background,
  },
  content: {
    flex: 1,
    padding: tokens.spacing.lg,
  },
  noPadding: {
    padding: 0,
  },
  scrollContent: {
    flexGrow: 1,
  },
});

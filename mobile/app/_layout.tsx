import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import 'react-native-reanimated';
import { PaperProvider } from 'react-native-paper';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import AppStartupLoadingScreen from '@/src/components/AppStartupLoadingScreen';
import { useAppBootstrap } from '@/src/bootstrap/useAppBootstrap';
import { appPaperTheme } from '@/src/theme/paperTheme';

SplashScreen.preventAutoHideAsync().catch(() => {
  // Ignore errors when splash is already managed by runtime.
});

export default function RootLayout() {
  const { isReady, stage } = useAppBootstrap();

  useEffect(() => {
    if (!isReady) {
      return;
    }

    SplashScreen.hideAsync().catch(() => {
      // Keep app startup resilient even if splash hide fails.
    });
  }, [isReady]);

  if (!isReady) {
    return <AppStartupLoadingScreen message={stage} />;
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <PaperProvider theme={appPaperTheme}>
          <Stack screenOptions={{ headerShown: false }}>
            <Stack.Screen name="index" />
            <Stack.Screen
              name="product-form"
              options={{
                headerShown: true,
                title: 'Product Form',
              }}
            />
            <Stack.Screen
              name="expense-form"
              options={{
                headerShown: true,
                title: 'Expense Form',
              }}
            />
            <Stack.Screen
              name="sale-detail"
              options={{
                headerShown: true,
                title: 'Sale Detail',
              }}
            />
            <Stack.Screen
              name="sale-success"
              options={{
                headerShown: true,
                title: 'Sale Receipt',
              }}
            />
          </Stack>
          <StatusBar style="auto" />
        </PaperProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import 'react-native-reanimated';

export default function RootLayout() {
  return (
    <>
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
          name="sale-detail"
          options={{
            headerShown: true,
            title: 'Sale Detail',
          }}
        />
      </Stack>
      <StatusBar style="auto" />
    </>
  );
}

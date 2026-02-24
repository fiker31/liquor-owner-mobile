import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import DashboardScreen from '../screens/DashboardScreen';
import InventoryAdjustmentScreen from '../screens/InventoryAdjustmentScreen';
import LoginScreen from '../screens/LoginScreen';
import NewSaleScreen from '../screens/NewSaleScreen';
import ProductsScreen from '../screens/ProductsScreen';
import ReportsScreen from '../screens/ReportsScreen';
import SalesHistoryScreen from '../screens/SalesHistoryScreen';
import { setApiAuthToken } from '../services/api';
import { getAuthToken } from '../storage/tokenStorage';
import type { RootTabParamList } from '../types/navigation';

const Tab = createBottomTabNavigator<RootTabParamList>();

export default function AppNavigator() {
  const [isAuthReady, setIsAuthReady] = useState(false);
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  useEffect(() => {
    async function restoreAuth() {
      const token = await getAuthToken();
      if (token) {
        setApiAuthToken(token);
        setIsAuthenticated(true);
      } else {
        setApiAuthToken(null);
        setIsAuthenticated(false);
      }
      setIsAuthReady(true);
    }

    restoreAuth();
  }, []);

  if (!isAuthReady) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator />
      </View>
    );
  }

  if (!isAuthenticated) {
    return (
      <Tab.Navigator
        screenOptions={{
          headerTitleAlign: 'center',
        }}
      >
        <Tab.Screen name="Login" options={{ tabBarStyle: { display: 'none' } }}>
          {() => <LoginScreen onLoginSuccess={() => setIsAuthenticated(true)} />}
        </Tab.Screen>
      </Tab.Navigator>
    );
  }

  return (
    <Tab.Navigator
      initialRouteName="Dashboard"
      screenOptions={{
        headerTitleAlign: 'center',
      }}
    >
      <Tab.Screen name="Dashboard" component={DashboardScreen} />
      <Tab.Screen name="Products" component={ProductsScreen} />
      <Tab.Screen name="Inventory" component={InventoryAdjustmentScreen} />
      <Tab.Screen name="New Sale" component={NewSaleScreen} />
      <Tab.Screen name="Sales History" component={SalesHistoryScreen} />
      <Tab.Screen name="Reports" component={ReportsScreen} />
    </Tab.Navigator>
  );
}

import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import AppStartupLoadingScreen from '../components/AppStartupLoadingScreen';
import AuditLogScreen from '../screens/AuditLogScreen';
import DashboardScreen from '../screens/DashboardScreen';
import ExpenseListScreen from '../screens/ExpenseListScreen';
import InventoryAdjustmentScreen from '../screens/InventoryAdjustmentScreen';
import LoginScreen from '../screens/LoginScreen';
import NewSaleScreen from '../screens/NewSaleScreen';
import ProductsScreen from '../screens/ProductsScreen';
import ReportsScreen from '../screens/ReportsScreen';
import SalesHistoryScreen from '../screens/SalesHistoryScreen';
import { setApiAuthToken } from '../services/api';
import { getAuthToken } from '../storage/tokenStorage';
import type { AuthenticatedTabName, RootTabParamList } from '../types/navigation';
import { AppIcon, TAB_ICON_BY_ROUTE } from '../ui/icons';

const Tab = createBottomTabNavigator<RootTabParamList>();

type AppNavigatorProps = {
  initialTab?: AuthenticatedTabName;
};

export default function AppNavigator({ initialTab }: AppNavigatorProps) {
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
    return <AppStartupLoadingScreen message="Restoring your session..." />;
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
      initialRouteName={initialTab ?? 'Dashboard'}
      screenOptions={({ route }) => ({
        headerTitleAlign: 'center',
        tabBarIcon: ({ color }) => (
          <AppIcon name={TAB_ICON_BY_ROUTE[route.name]} size="md" color={color} />
        ),
        headerTitle: () => (
          <View style={styles.headerTitleRow}>
            <AppIcon name={TAB_ICON_BY_ROUTE[route.name]} size="md" color="#334155" />
            <Text style={styles.headerTitleText}>{route.name}</Text>
          </View>
        ),
      })}
    >
      <Tab.Screen name="Dashboard" component={DashboardScreen} />
      <Tab.Screen name="Products" component={ProductsScreen} />
      <Tab.Screen name="Inventory" component={InventoryAdjustmentScreen} />
      <Tab.Screen name="New Sale" component={NewSaleScreen} />
      <Tab.Screen name="Sales History" component={SalesHistoryScreen} />
      <Tab.Screen name="Reports" component={ReportsScreen} />
      <Tab.Screen name="Expenses" component={ExpenseListScreen} />
      <Tab.Screen name="Audit Logs" component={AuditLogScreen} />
    </Tab.Navigator>
  );
}

const styles = StyleSheet.create({
  headerTitleRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 6,
  },
  headerTitleText: {
    color: '#0f172a',
    fontSize: 16,
    fontWeight: '600',
  },
});

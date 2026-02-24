import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';

import DashboardScreen from '../screens/DashboardScreen';
import InventoryAdjustmentScreen from '../screens/InventoryAdjustmentScreen';
import LoginScreen from '../screens/LoginScreen';
import NewSaleScreen from '../screens/NewSaleScreen';
import ProductsScreen from '../screens/ProductsScreen';
import ReportsScreen from '../screens/ReportsScreen';
import SalesHistoryScreen from '../screens/SalesHistoryScreen';

const Tab = createBottomTabNavigator();

export default function AppNavigator() {
  return (
    <Tab.Navigator
      initialRouteName="Login"
      screenOptions={{
        headerTitleAlign: 'center',
      }}
    >
      <Tab.Screen name="Login" component={LoginScreen} />
      <Tab.Screen name="Dashboard" component={DashboardScreen} />
      <Tab.Screen name="Products" component={ProductsScreen} />
      <Tab.Screen name="Inventory" component={InventoryAdjustmentScreen} />
      <Tab.Screen name="New Sale" component={NewSaleScreen} />
      <Tab.Screen name="Sales History" component={SalesHistoryScreen} />
      <Tab.Screen name="Reports" component={ReportsScreen} />
    </Tab.Navigator>
  );
}

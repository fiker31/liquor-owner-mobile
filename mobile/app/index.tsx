import { useLocalSearchParams } from 'expo-router';

import AppNavigator from '@/src/navigation/AppNavigator';
import type { AuthenticatedTabName, IndexRouteParams } from '@/src/types/navigation';

export default function Index() {
  const params = useLocalSearchParams<IndexRouteParams>();
  const allowedTabs: AuthenticatedTabName[] = [
    'Dashboard',
    'Products',
    'Inventory',
    'New Sale',
    'Sales History',
    'Reports',
    'Expenses',
    'Audit Logs',
  ];
  const initialTab = allowedTabs.includes(params.tab as AuthenticatedTabName)
    ? (params.tab as AuthenticatedTabName)
    : undefined;

  return <AppNavigator initialTab={initialTab} />;
}

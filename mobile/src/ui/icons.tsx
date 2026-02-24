import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import type { ComponentProps } from 'react';

export type AppIconName =
  | 'dashboard'
  | 'products'
  | 'inventory'
  | 'newSale'
  | 'salesHistory'
  | 'reports'
  | 'expenses'
  | 'audit'
  | 'logout'
  | 'search'
  | 'barcode'
  | 'add'
  | 'edit'
  | 'delete'
  | 'warning'
  | 'success';

const ICON_MAP: Record<AppIconName, ComponentProps<typeof MaterialCommunityIcons>['name']> = {
  dashboard: 'view-dashboard-outline',
  products: 'bottle-tonic-outline',
  inventory: 'warehouse',
  newSale: 'cash-register',
  salesHistory: 'history',
  reports: 'chart-line',
  expenses: 'receipt-text-outline',
  audit: 'clipboard-text-search-outline',
  logout: 'logout',
  search: 'magnify',
  barcode: 'barcode-scan',
  add: 'plus',
  edit: 'pencil-outline',
  delete: 'trash-can-outline',
  warning: 'alert-circle-outline',
  success: 'check-circle-outline',
};

export const ICON_SIZES = {
  sm: 16,
  md: 20,
  lg: 24,
} as const;

type AppIconProps = {
  name: AppIconName;
  size?: keyof typeof ICON_SIZES;
  color?: string;
};

export function AppIcon({ name, size = 'md', color = '#334155' }: AppIconProps) {
  return <MaterialCommunityIcons name={ICON_MAP[name]} size={ICON_SIZES[size]} color={color} />;
}

export const TAB_ICON_BY_ROUTE = {
  Dashboard: 'dashboard',
  Products: 'products',
  Inventory: 'inventory',
  'New Sale': 'newSale',
  'Sales History': 'salesHistory',
  Reports: 'reports',
  Expenses: 'expenses',
  'Audit Logs': 'audit',
  Login: 'dashboard',
} as const;

export type RootTabParamList = {
  Login: undefined;
  Dashboard: undefined;
  Products: undefined;
  Inventory: undefined;
  'New Sale': undefined;
  'Sales History': undefined;
  Reports: undefined;
  Expenses: undefined;
  'Audit Logs': undefined;
};

export type AuthenticatedTabName = Exclude<keyof RootTabParamList, 'Login'>;

export type ProductFormMode = 'create' | 'edit';

export type ProductFormRouteParams = {
  mode?: ProductFormMode;
  productId?: string;
};

export type ExpenseFormRouteParams = {
  mode?: ProductFormMode;
  expenseId?: string;
};

export type SaleDetailRouteParams = {
  saleId?: string;
};

export type IndexRouteParams = {
  tab?: AuthenticatedTabName;
};

export type SaleSuccessRouteParams = {
  saleId?: string;
  createdAt?: string;
  paymentMethod?: string;
  paymentAmount?: string;
  totalAmount?: string;
  itemsJson?: string;
};

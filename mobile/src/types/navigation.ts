export type RootTabParamList = {
  Login: undefined;
  Dashboard: undefined;
  Products: undefined;
  Inventory: undefined;
  'New Sale': undefined;
  'Sales History': undefined;
  Reports: undefined;
};

export type ProductFormMode = 'create' | 'edit';

export type ProductFormRouteParams = {
  mode?: ProductFormMode;
  productId?: string;
};

export type SaleDetailRouteParams = {
  saleId?: string;
};

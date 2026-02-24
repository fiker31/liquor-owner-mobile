import { useLocalSearchParams } from 'expo-router';

import SaleSuccessScreen from '@/src/screens/SaleSuccessScreen';
import type { SaleSuccessRouteParams } from '@/src/types/navigation';

export default function SaleSuccessRoute() {
  const params = useLocalSearchParams<SaleSuccessRouteParams>();

  return (
    <SaleSuccessScreen
      saleId={params.saleId}
      createdAt={params.createdAt}
      paymentMethod={params.paymentMethod}
      paymentAmount={params.paymentAmount}
      totalAmount={params.totalAmount}
      itemsJson={params.itemsJson}
    />
  );
}

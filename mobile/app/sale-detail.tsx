import { useLocalSearchParams } from 'expo-router';

import SaleDetailScreen from '@/src/screens/SaleDetailScreen';
import type { SaleDetailRouteParams } from '@/src/types/navigation';

export default function SaleDetailRoute() {
  const params = useLocalSearchParams<SaleDetailRouteParams>();

  return <SaleDetailScreen saleId={params.saleId} />;
}

import { useLocalSearchParams } from 'expo-router';

import ProductFormScreen from '@/src/screens/ProductFormScreen';
import type { ProductFormRouteParams } from '@/src/types/navigation';

export default function ProductFormRoute() {
  const params = useLocalSearchParams<ProductFormRouteParams>();
  const mode = params.mode === 'edit' ? 'edit' : 'create';

  return <ProductFormScreen mode={mode} productId={params.productId} />;
}

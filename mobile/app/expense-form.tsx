import { useLocalSearchParams } from 'expo-router';

import ExpenseFormScreen from '@/src/screens/ExpenseFormScreen';
import type { ExpenseFormRouteParams } from '@/src/types/navigation';

export default function ExpenseFormRoute() {
  const params = useLocalSearchParams<ExpenseFormRouteParams>();
  const mode = params.mode === 'edit' ? 'edit' : 'create';

  return <ExpenseFormScreen mode={mode} expenseId={params.expenseId} />;
}

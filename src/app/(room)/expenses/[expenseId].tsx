import { useLocalSearchParams } from 'expo-router';

import { ExpenseDetailScreen } from '@/features/expenses/ExpenseDetailScreen';
import { useActiveRoomId } from '@/providers/SessionProvider';

export default function ExpenseDetailRoute() {
  const { expenseId } = useLocalSearchParams<{ expenseId: string }>();
  return <ExpenseDetailScreen roomId={useActiveRoomId()} expenseId={String(expenseId)} />;
}

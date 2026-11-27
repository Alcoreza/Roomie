import { ExpenseForm } from '@/features/expenses/ExpenseForm';
import { useActiveRoomId } from '@/providers/SessionProvider';

export default function AddExpenseRoute() {
  return <ExpenseForm roomId={useActiveRoomId()} />;
}

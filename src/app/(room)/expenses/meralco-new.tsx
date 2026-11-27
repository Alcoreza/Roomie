import { ExpenseForm } from '@/features/expenses/ExpenseForm';
import { useActiveRoomId } from '@/providers/SessionProvider';

export default function AddMeralcoRoute() {
  return <ExpenseForm roomId={useActiveRoomId()} fixedCategory="meralco" />;
}

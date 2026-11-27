import { HistoryScreen } from '@/features/expenses/HistoryScreen';
import { useActiveRoomId } from '@/providers/SessionProvider';

export default function HistoryRoute() {
  return <HistoryScreen roomId={useActiveRoomId()} />;
}

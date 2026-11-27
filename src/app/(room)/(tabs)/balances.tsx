import { BalancesScreen } from '@/features/balances/BalancesScreen';
import { useActiveRoomId } from '@/providers/SessionProvider';

export default function BalancesRoute() {
  return <BalancesScreen roomId={useActiveRoomId()} />;
}

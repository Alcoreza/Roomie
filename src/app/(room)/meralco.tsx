import { MeralcoScreen } from '@/features/expenses/MeralcoScreen';
import { useActiveRoomId } from '@/providers/SessionProvider';

export default function MeralcoRoute() {
  return <MeralcoScreen roomId={useActiveRoomId()} />;
}

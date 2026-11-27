import { MembersScreen } from '@/features/rooms/MembersScreen';
import { useActiveRoomId } from '@/providers/SessionProvider';

export default function MembersRoute() {
  return <MembersScreen roomId={useActiveRoomId()} />;
}

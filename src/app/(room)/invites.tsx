import { InvitesScreen } from '@/features/rooms/InvitesScreen';
import { useActiveRoomId } from '@/providers/SessionProvider';

export default function InvitesRoute() {
  return <InvitesScreen roomId={useActiveRoomId()} />;
}

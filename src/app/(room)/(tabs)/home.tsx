import { HomeScreen } from '@/features/rooms/HomeScreen';
import { useActiveRoomId } from '@/providers/SessionProvider';

export default function HomeRoute() {
  return <HomeScreen roomId={useActiveRoomId()} />;
}

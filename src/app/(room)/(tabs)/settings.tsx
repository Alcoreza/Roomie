import { SettingsScreen } from '@/features/rooms/SettingsScreen';
import { useActiveRoomId } from '@/providers/SessionProvider';

export default function SettingsRoute() {
  return <SettingsScreen roomId={useActiveRoomId()} />;
}

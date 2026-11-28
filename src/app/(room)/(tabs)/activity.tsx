import { ActivityScreen } from '@/features/activity/ActivityScreen';
import { useActiveRoomId } from '@/providers/SessionProvider';

export default function ActivityRoute() {
  return <ActivityScreen roomId={useActiveRoomId()} />;
}

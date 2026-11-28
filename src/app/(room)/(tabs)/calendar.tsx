import { CalendarScreen } from '@/features/calendar/CalendarScreen';
import { useActiveRoomId } from '@/providers/SessionProvider';

export default function CalendarRoute() {
  return <CalendarScreen roomId={useActiveRoomId()} />;
}

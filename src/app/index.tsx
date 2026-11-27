import { Redirect } from 'expo-router';

import { useSession } from '@/providers/SessionProvider';

/** Sends people to the right area for their session and room state. */
export default function Index() {
  const { user, activeRoomId } = useSession();
  if (!user) return <Redirect href="/sign-in" />;
  if (!activeRoomId) return <Redirect href="/room-choice" />;
  return <Redirect href="/home" />;
}

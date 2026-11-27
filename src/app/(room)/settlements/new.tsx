import { useLocalSearchParams } from 'expo-router';

import { RecordSettlementScreen } from '@/features/settlements/RecordSettlementScreen';
import { useActiveRoomId } from '@/providers/SessionProvider';

/** Optional prefill from a balance card: ?from=<memberId>&to=<memberId>&amount=<centavos>. */
export default function RecordSettlementRoute() {
  const { from, to, amount } = useLocalSearchParams<{
    from?: string;
    to?: string;
    amount?: string;
  }>();
  // Route params are untrusted input: accept only a plain positive integer amount.
  const amountCentavos = amount && /^\d{1,11}$/.test(amount) ? Number(amount) : undefined;
  return (
    <RecordSettlementScreen
      roomId={useActiveRoomId()}
      prefill={{ fromMemberId: from, toMemberId: to, amountCentavos }}
    />
  );
}

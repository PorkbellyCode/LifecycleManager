import { useRouter } from 'expo-router';

import { HistoryScreen } from '@/ui/history/HistoryScreen';

export default function HistoryRoute() {
  const router = useRouter();
  return (
    <HistoryScreen
      onOpenRecord={(id) => router.push(`/record/${id}`)}
      onAddRecord={() => router.push('/record/new')}
    />
  );
}

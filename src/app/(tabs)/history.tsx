import { useRouter } from 'expo-router';

import { HistoryScreen } from '@/ui/history/HistoryScreen';

const pad = (n: number) => String(n).padStart(2, '0');

export default function HistoryRoute() {
  const router = useRouter();
  return (
    <HistoryScreen
      onOpenRecord={(id) => router.push(`/record/${id}`)}
      onAddRecord={(day) =>
        router.push({
          pathname: '/record/new',
          params: { date: `${day.year}-${pad(day.month)}-${pad(day.day)}` },
        })
      }
    />
  );
}

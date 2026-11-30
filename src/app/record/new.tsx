import { useLocalSearchParams, useRouter } from 'expo-router';

import type { LocalDate } from '@/domain/habit/day';
import { RecordEditorScreen } from '@/ui/record/RecordEditorScreen';

/** `YYYY-MM-DD` → LocalDate. 형식이 틀리면 undefined(오늘). */
function parseDateParam(value: string | undefined): LocalDate | undefined {
  const m = value ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(value) : null;
  if (!m) return undefined;
  return { year: Number(m[1]), month: Number(m[2]), day: Number(m[3]) };
}

export default function NewRecordRoute() {
  const router = useRouter();
  const { date } = useLocalSearchParams<{ date?: string }>();
  return (
    <RecordEditorScreen
      mode={{ kind: 'new', date: parseDateParam(date) }}
      onDone={() => router.back()}
    />
  );
}

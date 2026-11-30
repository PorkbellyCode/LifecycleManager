import { useRouter } from 'expo-router';

import { DayScheduleEditor } from '@/ui/settings/DayScheduleEditor';

export default function DaySettingsRoute() {
  const router = useRouter();
  return <DayScheduleEditor onDone={() => router.back()} />;
}

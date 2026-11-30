import { useRouter } from 'expo-router';

import { HabitProfileEditor } from '@/ui/settings/HabitProfileEditor';

export default function HabitSettingsRoute() {
  const router = useRouter();
  return <HabitProfileEditor onDone={() => router.back()} />;
}

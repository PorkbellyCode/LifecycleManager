import { useRouter } from 'expo-router';

import { BackupSection } from '@/ui/settings/BackupSection';
import { SettingsScreen } from '@/ui/settings/SettingsScreen';

export default function SettingsTab() {
  const router = useRouter();
  return (
    <SettingsScreen
      dataSection={(onChanged) => (
        <BackupSection onChanged={onChanged} onDeletedAll={() => router.replace('/onboarding')} />
      )}
    />
  );
}

import { DevMemoCard } from '@/ui/settings/DevMemoCard';
import { PlaceholderScreen } from '@/ui/PlaceholderScreen';

export default function SettingsScreen() {
  return (
    <PlaceholderScreen
      title="Settings"
      subtitle="앱 설정과 내 데이터"
      emoji="⚙️"
      upcoming={[
        '기상·취침 시간, 흡연량 (W05)',
        '데이터 내보내기·가져오기 (W05)',
        '알림 설정 (W07)',
      ]}
    >
      <DevMemoCard />
    </PlaceholderScreen>
  );
}

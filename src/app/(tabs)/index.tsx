import { PlaceholderScreen } from '@/ui/PlaceholderScreen';

export default function HomeScreen() {
  return (
    <PlaceholderScreen
      title="Home"
      subtitle="오늘의 상태를 한눈에"
      emoji="🏋️"
      upcoming={[
        '원탭 기록 버튼 (W03)',
        '오늘 몇 개 / 목표 몇 개 (W03·W10)',
        '대표 캐릭터 (W13)',
        '오늘의 미션 (W14)',
      ]}
    />
  );
}

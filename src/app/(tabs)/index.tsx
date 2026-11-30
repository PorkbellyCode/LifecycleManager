import { PlaceholderScreen } from '@/ui/PlaceholderScreen';

export default function HomeScreen() {
  return (
    <PlaceholderScreen
      title="오늘"
      subtitle="오늘 기록"
      upcoming={[
        '원탭 기록 버튼 (W03)',
        '오늘 몇 개 / 목표 몇 개 (W03·W10)',
        '대표 캐릭터 (W13)',
        '오늘의 미션 (W14)',
      ]}
    />
  );
}

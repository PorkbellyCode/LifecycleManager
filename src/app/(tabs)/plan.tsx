import { PlaceholderScreen } from '@/ui/PlaceholderScreen';

export default function PlanScreen() {
  return (
    <PlaceholderScreen
      title="Plan"
      subtitle="조금씩 줄이는 감축 계획"
      emoji="📉"
      upcoming={[
        '기준량 측정·감축 곡선 (W09)',
        '단계별 목표와 진행 상황 (W10)',
        '계획 대비 실제 (W10)',
      ]}
    />
  );
}

import { PlaceholderScreen } from '@/ui/PlaceholderScreen';

export default function PlanScreen() {
  return (
    <PlaceholderScreen
      title="계획"
      subtitle="줄여 가는 계획"
      upcoming={[
        '기준량 측정·감축 곡선 (W09)',
        '단계별 목표와 진행 상황 (W10)',
        '계획 대비 실제 (W10)',
      ]}
    />
  );
}

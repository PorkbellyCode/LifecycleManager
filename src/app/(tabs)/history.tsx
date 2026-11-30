import { PlaceholderScreen } from '@/ui/PlaceholderScreen';

export default function HistoryScreen() {
  return (
    <PlaceholderScreen
      title="기록"
      subtitle="지난 기록"
      upcoming={[
        '기록 목록·수정·삭제 (W04)',
        '과거 기록 입력 (W04)',
        '일별 통계·시간대 패턴 (W15)',
      ]}
    />
  );
}

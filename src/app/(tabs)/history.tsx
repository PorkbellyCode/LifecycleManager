import { PlaceholderScreen } from '@/ui/PlaceholderScreen';

export default function HistoryScreen() {
  return (
    <PlaceholderScreen
      title="History"
      subtitle="내 기록 돌아보기"
      emoji="📒"
      upcoming={[
        '기록 목록·수정·삭제 (W04)',
        '과거 기록 입력 (W04)',
        '일별 통계·시간대 패턴 (W15)',
      ]}
    />
  );
}

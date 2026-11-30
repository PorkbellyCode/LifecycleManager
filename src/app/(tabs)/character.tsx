import { PlaceholderScreen } from '@/ui/PlaceholderScreen';

export default function CharacterScreen() {
  return (
    <PlaceholderScreen
      title="Character"
      subtitle="모은 캐릭터와 도감"
      emoji="🥚"
      upcoming={[
        '알 깨기·뽑기 (W12)',
        '30칸 도감, 미수집은 실루엣 (W13)',
        '합성·진화, 대표 캐릭터 (W13)',
      ]}
    />
  );
}

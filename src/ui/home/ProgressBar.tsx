import { View } from 'react-native';

type Props = { count: number; target: number };

/** 목표가 있을 때만 쓴다. 목표를 넘어도 색은 그대로(중립). */
export function ProgressBar({ count, target }: Props) {
  const ratio = target > 0 ? Math.min(count / target, 1) : 0;
  return (
    <View className="mt-3 h-2 overflow-hidden rounded-full bg-fill">
      <View className="h-2 rounded-full bg-success" style={{ width: `${ratio * 100}%` }} />
    </View>
  );
}

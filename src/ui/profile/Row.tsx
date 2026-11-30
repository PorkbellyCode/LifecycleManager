import type { ReactNode } from 'react';
import { Text, View } from 'react-native';

/** 라벨 왼쪽, 값·조작 오른쪽의 얇은 구분선 행 */
export function FieldRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View className="min-h-12 flex-row items-center justify-between border-b border-line py-2">
      <Text className="text-body text-ink">{label}</Text>
      {children}
    </View>
  );
}

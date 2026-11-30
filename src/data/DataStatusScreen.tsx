import { ActivityIndicator, Text, View } from 'react-native';

import { colors } from '@/ui/tokens';

/** DB 준비 중·실패 화면 */
export function DataStatusScreen({ error }: { error?: Error }) {
  return (
    <View className="flex-1 items-center justify-center bg-cream px-8">
      {error ? (
        <>
          <Text className="text-title font-black text-ink">데이터를 열지 못했어요</Text>
          <Text className="mt-2 text-center text-body text-muted">{error.message}</Text>
        </>
      ) : (
        <ActivityIndicator color={colors.pink} />
      )}
    </View>
  );
}

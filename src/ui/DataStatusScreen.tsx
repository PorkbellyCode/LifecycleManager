import { ActivityIndicator, Text, View } from 'react-native';

import { colors } from '@/ui/tokens';

type Props = {
  error?: Error;
  /** 원래 오류 메시지를 보여줄지. 기본은 개발 중(__DEV__)에만 */
  showDetails?: boolean;
};

/** DB 준비 중·실패 화면 */
export function DataStatusScreen({ error, showDetails = __DEV__ }: Props) {
  return (
    <View className="flex-1 items-center justify-center bg-cream px-8">
      {error ? (
        <>
          <Text className="text-title font-black text-ink">데이터를 열지 못했어요</Text>
          <Text className="mt-2 text-center text-body text-muted">
            앱을 완전히 껐다가 다시 열어 보세요.
          </Text>
          {showDetails ? (
            <Text className="mt-4 text-center text-caption text-muted">{error.message}</Text>
          ) : null}
        </>
      ) : (
        <ActivityIndicator accessibilityLabel="불러오는 중" color={colors.pink} />
      )}
    </View>
  );
}

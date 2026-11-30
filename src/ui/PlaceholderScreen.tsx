import type { ReactNode } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

type Props = {
  title: string;
  subtitle: string;
  /** 이 화면에 앞으로 들어올 것들 (계획서 주차 표시) */
  upcoming: string[];
  /** 목록 아래에 붙일 내용 (예: Settings의 개발용 카드) */
  children?: ReactNode;
};

/** W01용 빈 화면. 각 탭에 무엇이 들어올지 보여준다. */
export function PlaceholderScreen({ title, subtitle, upcoming, children }: Props) {
  return (
    <SafeAreaView edges={['top']} className="flex-1 bg-bg">
      <ScrollView
        className="flex-1"
        contentContainerClassName="px-5 pb-10 pt-4"
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
      >
        <Text className="text-largeTitle font-bold text-ink">{title}</Text>
        <Text className="mt-1 text-body text-muted">{subtitle}</Text>

        <Text className="mt-8 text-caption font-semibold text-muted">곧 들어올 것</Text>
        <View className="mt-2 border-t border-line">
          {upcoming.map((item) => (
            <View key={item} className="border-b border-line py-3">
              <Text className="text-body text-ink">{item}</Text>
            </View>
          ))}
        </View>

        {children}
      </ScrollView>
    </SafeAreaView>
  );
}

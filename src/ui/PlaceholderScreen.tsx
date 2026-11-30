import type { ReactNode } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

type Props = {
  title: string;
  subtitle: string;
  emoji: string;
  /** 이 화면에 앞으로 들어올 것들 (계획서 주차 표시) */
  upcoming: string[];
  /** 목록 아래에 붙일 내용 (예: Settings의 개발용 카드) */
  children?: ReactNode;
};

/** W01용 빈 화면. 각 탭에 무엇이 들어올지 보여준다. */
export function PlaceholderScreen({ title, subtitle, emoji, upcoming, children }: Props) {
  return (
    <SafeAreaView edges={['top']} className="flex-1 bg-cream">
      <ScrollView
        className="flex-1"
        contentContainerClassName="px-5 pb-10 pt-4"
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
      >
        <Text className="text-display font-black text-ink">{title}</Text>
        <Text className="mt-1 text-body text-muted">{subtitle}</Text>

        <View className="mt-6 items-center rounded-3xl border-[3px] border-ink bg-card px-5 py-8 shadow">
          <Text className="text-[56px]">{emoji}</Text>
          <Text className="mt-3 text-body font-bold text-ink">아직 빈 화면이에요</Text>
        </View>

        <Text className="mt-6 text-caption font-bold uppercase tracking-widest text-muted">
          곧 들어올 것
        </Text>
        <View className="mt-2 gap-2">
          {upcoming.map((item) => (
            <View
              key={item}
              className="flex-row items-center rounded-2xl border-2 border-ink bg-card px-4 py-3"
            >
              <View className="mr-3 h-2.5 w-2.5 rounded-full bg-pink" />
              <Text className="flex-1 text-body text-ink">{item}</Text>
            </View>
          ))}
        </View>

        {children}
      </ScrollView>
    </SafeAreaView>
  );
}

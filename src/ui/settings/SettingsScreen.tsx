import { useRouter } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { typeLabel } from '../../../content/habits/smoking';
import { useRepositories } from '@/data/RepositoriesContext';
import type { Clock } from '@/domain/shared/clock';
import { systemTimeZone } from '@/platform/systemTimeZone';

import { lastExportedCaption } from './lastExported';
import { useSettingsSummary } from './useSettingsSummary';

type Props = {
  clock?: Clock;
  timeZone?: string;
  /**
   * 데이터 구역(Task 7의 BackupSection). 내보내기·가져오기 뒤 요약을 다시 읽도록 onChanged를 받는다.
   * 없으면 마지막 내보내기 안내만 보인다.
   */
  dataSection?: (onChanged: () => void) => ReactNode;
};

const TABULAR = { fontVariant: ['tabular-nums' as const] };

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View className="mt-8">
      <Text accessibilityRole="header" className="pb-2 text-caption text-muted">
        {title}
      </Text>
      <View className="border-t border-line">{children}</View>
    </View>
  );
}

function ValueRow({
  label,
  value,
  onPress,
}: {
  label: string;
  value: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      className="min-h-12 flex-row items-center justify-between border-b border-line py-2 active:opacity-60"
    >
      <Text className="text-body text-ink">{label}</Text>
      <Text className="text-body text-muted" style={TABULAR}>
        {value}
      </Text>
    </Pressable>
  );
}

export function SettingsScreen({ timeZone, dataSection }: Props) {
  const router = useRouter();
  const { settings } = useRepositories();
  const { summary, reload } = useSettingsSummary(settings);
  // 고정 timeZone prop(테스트)이 있으면 그것을, 없으면 이 화면을 연 시점의 기기 시간대를 쓴다
  const [zone] = useState(() => timeZone ?? systemTimeZone());

  const profile = summary?.profile;

  return (
    <SafeAreaView edges={['top']} className="flex-1 bg-bg">
      <ScrollView className="flex-1" contentContainerClassName="px-5 pb-8 pt-4">
        <Text className="text-largeTitle font-bold text-ink">설정</Text>

        <Section title="내 습관">
          <ValueRow
            label="하루 평균"
            value={profile ? `${profile.usualDailyQuantity}개비` : '—'}
            onPress={() => router.push('/settings/habit')}
          />
          <ValueRow
            label="유형"
            value={profile ? typeLabel(profile.type) : '—'}
            onPress={() => router.push('/settings/habit')}
          />
        </Section>

        <Section title="하루">
          <ValueRow
            label="기상"
            value={summary?.wake ?? '—'}
            onPress={() => router.push('/settings/day')}
          />
          <ValueRow
            label="취침"
            value={summary?.sleep ?? '—'}
            onPress={() => router.push('/settings/day')}
          />
        </Section>

        <Section title="데이터">
          {dataSection ? (
            dataSection(() => void reload())
          ) : summary ? (
            <Text className="py-3 text-caption text-muted" style={TABULAR}>
              {lastExportedCaption(summary.lastExportedAt, zone)}
            </Text>
          ) : null}
        </Section>
      </ScrollView>
    </SafeAreaView>
  );
}

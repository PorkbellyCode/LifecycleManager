import { useEffect, useState } from 'react';
import { AppState, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useRepositories } from '@/data/RepositoriesContext';
import type { LocalDate } from '@/domain/habit/day';
import type { Clock } from '@/domain/shared/clock';
import { systemClock } from '@/platform/systemClock';
import { systemTimeZone } from '@/platform/systemTimeZone';

import { ProgressBar } from './ProgressBar';
import { useToday } from './useToday';

type Props = {
  clock?: Clock;
  timeZone?: string;
  /** 하루 목표. W10 전에는 없다. */
  target?: number;
};

const TABULAR = { fontVariant: ['tabular-nums' as const] };

function formatDay(day: LocalDate): string {
  return new Date(Date.UTC(day.year, day.month - 1, day.day)).toLocaleDateString('ko-KR', {
    month: 'long',
    day: 'numeric',
    weekday: 'long',
    timeZone: 'UTC',
  });
}

function formatTime(at: Date, timeZone: string): string {
  return at.toLocaleTimeString('ko-KR', { hour: 'numeric', minute: '2-digit', timeZone });
}

export function TodayScreen({ clock = systemClock, timeZone, target }: Props) {
  // 고정 timeZone prop(테스트)이 있으면 그것을, 없으면 앱이 활성화될 때마다 기기 시간대를 다시 읽는다
  const [systemZone, setSystemZone] = useState(systemTimeZone);
  useEffect(() => {
    if (timeZone) return;
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') setSystemZone(systemTimeZone());
    });
    return () => subscription.remove();
  }, [timeZone]);
  const zone = timeZone ?? systemZone;
  const { records, settings } = useRepositories();
  const today = useToday(records, settings, clock, zone);
  const count = today.records.reduce((sum, r) => sum + r.quantity, 0);

  return (
    <SafeAreaView edges={['top']} className="flex-1 bg-bg">
      <ScrollView className="flex-1" contentContainerClassName="px-5 pb-6 pt-4">
        <Text className="text-largeTitle font-bold text-ink">오늘</Text>
        <Text className="mt-1 text-body text-muted">{formatDay(today.day)}</Text>

        <View className="mt-6 flex-row items-end">
          <Text className="text-display font-bold text-ink" style={TABULAR}>
            {count}
          </Text>
          {target !== undefined ? (
            <Text className="mb-3 ml-2 text-title text-muted" style={TABULAR}>
              {`/ ${target}`}
            </Text>
          ) : (
            <Text className="mb-3 ml-2 text-body text-muted">개비</Text>
          )}
        </View>
        {target !== undefined ? <ProgressBar count={count} target={target} /> : null}

        <View className="mt-6 border-t border-line">
          {today.status === 'loadFailed' ? (
            <Text className="py-3 text-body text-muted">불러오지 못했어요</Text>
          ) : today.records.length === 0 ? (
            today.status === 'ready' ? (
              <Text className="py-3 text-body text-muted">기록 없음</Text>
            ) : null
          ) : (
            today.records.map((r) => (
              <View key={r.id} className="flex-row justify-between border-b border-line py-3">
                <Text className="text-body text-ink" style={TABULAR}>
                  {formatTime(r.occurredAt, r.timeZone)}
                </Text>
                {r.quantity > 1 ? (
                  <Text
                    className="text-body text-muted"
                    style={TABULAR}
                  >{`${r.quantity}개비`}</Text>
                ) : null}
              </View>
            ))
          )}
        </View>
      </ScrollView>

      <View className="px-5 pb-4 pt-2">
        {today.saveFailed ? (
          <Text className="mb-2 text-center text-caption text-muted">저장하지 못했어요</Text>
        ) : null}
        {today.canUndo ? (
          <View className="mb-2 flex-row items-center justify-center">
            <Text className="text-caption text-muted">기록했어요 · </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="되돌리기"
              hitSlop={12}
              className="py-2"
              onPress={today.undo}
            >
              <Text className="text-caption font-semibold text-primary">되돌리기</Text>
            </Pressable>
          </View>
        ) : null}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="기록하기"
          onPress={today.add}
          className="h-14 items-center justify-center rounded-2xl bg-primary active:opacity-80"
        >
          <Text className="text-body font-bold text-onPrimary">기록하기</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

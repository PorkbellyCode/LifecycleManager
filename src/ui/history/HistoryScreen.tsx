import Ionicons from '@expo/vector-icons/Ionicons';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useRepositories } from '@/data/RepositoriesContext';
import type { SmokingRecord } from '@/data/records/SmokingRecordRepository';
import { addDays, isSameLocalDate, type LocalDate } from '@/domain/habit/day';
import type { Clock } from '@/domain/shared/clock';
import { systemClock } from '@/platform/systemClock';
import { systemTimeZone } from '@/platform/systemTimeZone';
import { formatClock, formatDayLabel, recordSummary } from '@/ui/record/format';
import { useThemeColors } from '@/ui/useThemeColors';

import { useHistory } from './useHistory';

type Props = {
  clock?: Clock;
  timeZone?: string;
  onOpenRecord?: (id: string) => void;
  onAddRecord?: (day: LocalDate) => void;
};

const TABULAR = { fontVariant: ['tabular-nums' as const] };

function dayTitle(day: LocalDate, today: LocalDate): string {
  if (isSameLocalDate(day, today)) return '오늘';
  if (isSameLocalDate(day, addDays(today, -1))) return '어제';
  return formatDayLabel(day);
}

function RecordRow({ record, onPress }: { record: SmokingRecord; onPress: () => void }) {
  const clockText = formatClock(record.occurredAt, record.timeZone);
  const summary = recordSummary(record);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${clockText} 기록 수정`}
      onPress={onPress}
      className="min-h-12 flex-row items-center border-b border-line py-3 active:opacity-60"
    >
      <Text className="text-body text-ink" style={TABULAR}>
        {clockText}
      </Text>
      <Text numberOfLines={1} className="mx-3 flex-1 text-body text-muted">
        {summary}
      </Text>
      {record.quantity > 1 ? (
        <Text className="text-body text-muted" style={TABULAR}>{`${record.quantity}개비`}</Text>
      ) : null}
    </Pressable>
  );
}

export function HistoryScreen({ clock = systemClock, timeZone, onOpenRecord, onAddRecord }: Props) {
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
  const history = useHistory(records, settings, clock, zone);
  const colors = useThemeColors();

  // 처음 진입은 훅이 읽으므로 건너뛰고, 편집 화면에서 돌아오는 등 다시 포커스될 때만 읽는다
  const firstFocus = useRef(true);
  const { reload } = history;
  useFocusEffect(
    useCallback(() => {
      if (firstFocus.current) {
        firstFocus.current = false;
        return;
      }
      void reload();
    }, [reload]),
  );

  return (
    <SafeAreaView edges={['top']} className="flex-1 bg-bg">
      <View className="flex-row items-center justify-between px-5 pb-2 pt-4">
        <Text className="text-largeTitle font-bold text-ink">기록</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="지난 기록 추가"
          hitSlop={12}
          onPress={() => onAddRecord?.(history.today)}
          className="h-10 w-10 items-center justify-center active:opacity-60"
        >
          <Ionicons name="add" size={28} color={colors.primary} />
        </Pressable>
      </View>

      <ScrollView className="flex-1" contentContainerClassName="px-5 pb-8">
        {history.status === 'loadFailed' ? (
          <Text className="py-3 text-body text-muted">불러오지 못했어요</Text>
        ) : null}
        {history.groups.map((group) => (
          <View key={`${group.day.year}-${group.day.month}-${group.day.day}`} className="mt-6">
            <View
              accessible
              accessibilityRole="header"
              className="flex-row items-baseline justify-between border-b border-line pb-2"
            >
              <Text className="text-title font-bold text-ink">
                {dayTitle(group.day, history.today)}
              </Text>
              {group.total > 0 ? (
                <Text className="text-body text-ink" style={TABULAR}>{`${group.total}개비`}</Text>
              ) : null}
            </View>
            {group.entries.length === 0 ? (
              <Text className="py-3 text-body text-muted">기록 없음</Text>
            ) : (
              group.entries.map((r) => (
                <RecordRow key={r.id} record={r} onPress={() => onOpenRecord?.(r.id)} />
              ))
            )}
          </View>
        ))}
        {history.status === 'ready' ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="더 보기"
            onPress={history.showMore}
            className="mt-6 items-center py-3 active:opacity-60"
          >
            <Text className="text-body font-semibold text-primary">더 보기</Text>
          </Pressable>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

import { useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { SMOKING_TRIGGERS, SMOKING_TYPES } from '../../../content/habits/smoking';
import { useRepositories } from '@/data/RepositoriesContext';
import { MAX_MEMO_LENGTH, MAX_QUANTITY, type LogInputError } from '@/domain/habit/logInput';
import type { Clock } from '@/domain/shared/clock';
import { systemClock } from '@/platform/systemClock';
import { systemTimeZone } from '@/platform/systemTimeZone';
import { formatDayLabel } from '@/ui/record/format';

import { useRecordEditor, type EditorMode } from './useRecordEditor';

type Props = {
  mode: EditorMode;
  clock?: Clock;
  timeZone?: string;
  onDone: () => void;
};

const TABULAR = { fontVariant: ['tabular-nums' as const] };

const ERROR_TEXT: Record<LogInputError, string> = {
  timeFormat: '시각을 14:05처럼 적어 주세요',
  future: '지금보다 나중 시각은 저장할 수 없어요',
  quantity: `수량은 1~${MAX_QUANTITY} 사이로 적어 주세요`,
  memoTooLong: '메모는 200자까지 적을 수 있어요',
};

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View className="min-h-12 flex-row items-center justify-between border-b border-line px-4 py-2">
      <Text className="text-body text-ink">{label}</Text>
      {children}
    </View>
  );
}

function StepButton({
  label,
  text,
  disabled,
  onPress,
}: {
  label: string;
  text: string;
  disabled?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      hitSlop={8}
      onPress={onPress}
      className={`h-10 w-10 items-center justify-center rounded-full bg-fill active:opacity-60 ${
        disabled ? 'opacity-40' : ''
      }`}
    >
      <Text className="text-title text-ink">{text}</Text>
    </Pressable>
  );
}

export function RecordEditorScreen({ mode, clock = systemClock, timeZone, onDone }: Props) {
  // 고정 timeZone prop(테스트)이 있으면 그것을, 없으면 편집기를 연 시점의 기기 시간대를 쓴다
  const [zone] = useState(() => timeZone ?? systemTimeZone());
  const { records, settings } = useRepositories();
  const e = useRecordEditor(records, mode, clock, zone, onDone, settings);

  if (e.status === 'notFound') {
    return (
      <SafeAreaView className="flex-1 items-center justify-center bg-bg px-5">
        <Text className="text-body text-muted">기록을 찾지 못했어요</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="닫기"
          onPress={onDone}
          className="mt-4 h-12 items-center justify-center px-6 active:opacity-60"
        >
          <Text className="text-body font-semibold text-primary">닫기</Text>
        </Pressable>
      </SafeAreaView>
    );
  }

  const isEdit = mode.kind === 'edit';
  const ready = e.status === 'ready';

  return (
    <SafeAreaView className="flex-1 bg-bg">
      <View className="flex-row items-center justify-between px-5 py-3">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="취소"
          hitSlop={12}
          onPress={onDone}
          className="active:opacity-60"
        >
          <Text className="text-body text-primary">취소</Text>
        </Pressable>
        <Text className="text-body font-semibold text-ink">
          {isEdit ? '기록 수정' : '기록 추가'}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="저장"
          accessibilityState={{ disabled: e.saving || !ready }}
          disabled={e.saving || !ready}
          hitSlop={12}
          onPress={e.save}
          className={`active:opacity-60 ${e.saving || !ready ? 'opacity-40' : ''}`}
        >
          <Text className="text-body font-bold text-primary">저장</Text>
        </Pressable>
      </View>

      {e.errors.length > 0 || e.saveFailed ? (
        <View className="px-5 pb-2">
          {e.errors.map((err) => (
            <Text key={err} className="text-caption text-muted">
              {ERROR_TEXT[err]}
            </Text>
          ))}
          {e.saveFailed ? <Text className="text-caption text-muted">저장하지 못했어요</Text> : null}
        </View>
      ) : null}

      <ScrollView className="flex-1" contentContainerClassName="px-5 pb-8 pt-2">
        <View className="overflow-hidden rounded-2xl border border-line bg-fill">
          <Row label="날짜">
            <View className="flex-row items-center">
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="이전 날짜"
                hitSlop={8}
                onPress={e.prevDate}
                className="h-10 w-8 items-center justify-center active:opacity-60"
              >
                <Text className="text-title text-primary">‹</Text>
              </Pressable>
              <Text className="mx-1 text-body text-ink" style={TABULAR}>
                {formatDayLabel(e.date)}
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="다음 날짜"
                accessibilityState={{ disabled: !e.canGoNext }}
                disabled={!e.canGoNext}
                hitSlop={8}
                onPress={e.nextDate}
                className={`h-10 w-8 items-center justify-center active:opacity-60 ${
                  e.canGoNext ? '' : 'opacity-30'
                }`}
              >
                <Text className="text-title text-primary">›</Text>
              </Pressable>
            </View>
          </Row>

          <Row label="시각">
            <TextInput
              accessibilityLabel="시각"
              value={e.timeText}
              onChangeText={e.setTimeText}
              placeholder="14:05"
              keyboardType="numbers-and-punctuation"
              className="min-w-24 text-right text-body text-ink"
              style={TABULAR}
            />
          </Row>

          <View className="border-b border-line px-4 py-2">
            <Text className="mb-2 text-body text-ink">유형</Text>
            <View className="flex-row rounded-xl bg-fill p-1">
              {SMOKING_TYPES.map((t) => {
                const selected = e.type === t.key;
                return (
                  <Pressable
                    key={t.key}
                    accessibilityRole="radio"
                    accessibilityLabel={t.label}
                    accessibilityState={{ selected }}
                    onPress={() => e.setType(t.key)}
                    className={`h-10 flex-1 items-center justify-center rounded-lg ${
                      selected ? 'bg-ink' : 'bg-fill'
                    }`}
                  >
                    <Text className={`text-body ${selected ? 'text-bg' : 'text-ink'}`}>
                      {t.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <Row label="수량">
            <View className="flex-row items-center">
              <StepButton
                label="수량 줄이기"
                text="−"
                disabled={e.quantity <= 1}
                onPress={e.decQuantity}
              />
              <Text className="min-w-10 text-center text-body text-ink" style={TABULAR}>
                {e.quantity}
              </Text>
              <StepButton
                label="수량 늘리기"
                text="+"
                disabled={e.quantity >= MAX_QUANTITY}
                onPress={e.incQuantity}
              />
            </View>
          </Row>

          <View className="border-b border-line px-4 py-2">
            <Text className="mb-2 text-body text-ink">트리거</Text>
            <View className="flex-row flex-wrap">
              {SMOKING_TRIGGERS.map((t) => {
                const selected = e.trigger === t.key;
                return (
                  <Pressable
                    key={t.key}
                    accessibilityRole="checkbox"
                    accessibilityLabel={t.label}
                    accessibilityState={{ checked: selected }}
                    onPress={() => e.toggleTrigger(t.key)}
                    className={`mb-2 mr-2 h-9 items-center justify-center rounded-full px-4 ${
                      selected ? 'bg-ink' : 'bg-fill'
                    }`}
                  >
                    <Text className={`text-body ${selected ? 'text-bg' : 'text-ink'}`}>
                      {t.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View className="px-4 py-2">
            <Text className="mb-1 text-body text-ink">메모</Text>
            <TextInput
              accessibilityLabel="메모"
              value={e.memo}
              onChangeText={e.setMemo}
              multiline
              className="min-h-20 text-body text-ink"
              style={{ textAlignVertical: 'top' }}
            />
            <Text className="text-right text-caption text-muted" style={TABULAR}>
              {`${e.memo.trim().length}/${MAX_MEMO_LENGTH}`}
            </Text>
          </View>
        </View>

        {isEdit && ready ? (
          <View className="mt-6 items-center">
            {e.confirmingDelete ? (
              <View className="flex-row items-center">
                <Text className="text-body text-ink">삭제할까요?</Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="삭제"
                  disabled={e.saving}
                  hitSlop={8}
                  onPress={e.confirmDelete}
                  className="ml-4 h-12 justify-center px-3 active:opacity-60"
                >
                  <Text className="text-body font-semibold text-danger">삭제</Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="삭제 취소"
                  hitSlop={8}
                  onPress={e.cancelDelete}
                  className="h-12 justify-center px-3 active:opacity-60"
                >
                  <Text className="text-body text-primary">취소</Text>
                </Pressable>
              </View>
            ) : (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="기록 삭제"
                hitSlop={8}
                onPress={e.askDelete}
                className="h-12 justify-center px-6 active:opacity-60"
              >
                <Text className="text-body text-danger">기록 삭제</Text>
              </Pressable>
            )}
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

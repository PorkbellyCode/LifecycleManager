import { Pressable, Text, View } from 'react-native';

import { SMOKING_TYPES } from '../../../content/habits/smoking';
import type { HabitProfile } from '@/data/settings/SettingsRepository';
import {
  MAX_USUAL_QUANTITY,
  MIN_USUAL_QUANTITY,
  clampUsualQuantity,
} from '@/domain/habit/profileInput';

import { FieldRow } from './Row';

type Props = { value: HabitProfile; onChange: (v: HabitProfile) => void };

const TABULAR = { fontVariant: ['tabular-nums' as const] };

function StepButton({
  label,
  text,
  disabled,
  onPress,
}: {
  label: string;
  text: string;
  disabled: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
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

/** 하루 평균 수량(−/+)과 유형 칩. 값은 부모가 들고 있다. */
export function HabitProfileFields({ value, onChange }: Props) {
  const q = value.usualDailyQuantity;
  const setQuantity = (n: number) =>
    onChange({ ...value, usualDailyQuantity: clampUsualQuantity(n) });
  return (
    <View>
      <FieldRow label="하루 평균">
        <View className="flex-row items-center">
          <StepButton
            label="하루 평균 줄이기"
            text="−"
            disabled={q <= MIN_USUAL_QUANTITY}
            onPress={() => setQuantity(q - 1)}
          />
          <Text className="min-w-16 text-center text-body text-ink" style={TABULAR}>
            {`${q}개비`}
          </Text>
          <StepButton
            label="하루 평균 늘리기"
            text="+"
            disabled={q >= MAX_USUAL_QUANTITY}
            onPress={() => setQuantity(q + 1)}
          />
        </View>
      </FieldRow>
      <View className="border-b border-line py-2">
        <Text className="mb-2 text-body text-ink">유형</Text>
        <View className="flex-row">
          {SMOKING_TYPES.map((t) => {
            const selected = value.type === t.key;
            return (
              <Pressable
                key={t.key}
                accessibilityRole="radio"
                accessibilityLabel={t.label}
                accessibilityState={{ selected }}
                onPress={() => onChange({ ...value, type: t.key })}
                className={`mr-2 h-9 items-center justify-center rounded-full px-4 ${
                  selected ? 'bg-primary' : 'bg-fill'
                }`}
              >
                <Text className={`text-body ${selected ? 'text-onPrimary' : 'text-ink'}`}>
                  {t.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>
    </View>
  );
}

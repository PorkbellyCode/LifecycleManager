import { Text, TextInput, View } from 'react-native';

import type { ScheduleInputError } from '@/domain/habit/profileInput';

import { FieldRow } from './Row';

type Props = {
  wake: string;
  sleep: string;
  onChange: (v: { wake: string; sleep: string }) => void;
  errors: ScheduleInputError[];
};

const TABULAR = { fontVariant: ['tabular-nums' as const] };

export const SCHEDULE_ERROR_TEXT: Record<ScheduleInputError, string> = {
  wakeFormat: '기상 시각을 07:00처럼 적어 주세요',
  sleepFormat: '취침 시각을 23:00처럼 적어 주세요',
  same: '기상과 취침 시각이 달라야 해요',
};

/** 기상·취침 HH:MM 입력칸. 값은 부모가 들고 있다. */
export function DayScheduleFields({ wake, sleep, onChange, errors }: Props) {
  return (
    <View>
      <FieldRow label="기상">
        <TextInput
          accessibilityLabel="기상 시각"
          value={wake}
          onChangeText={(t) => onChange({ wake: t, sleep })}
          placeholder="07:00"
          keyboardType="numbers-and-punctuation"
          maxLength={5}
          className="min-w-24 text-right text-body text-ink"
          style={TABULAR}
        />
      </FieldRow>
      <FieldRow label="취침">
        <TextInput
          accessibilityLabel="취침 시각"
          value={sleep}
          onChangeText={(t) => onChange({ wake, sleep: t })}
          placeholder="23:00"
          keyboardType="numbers-and-punctuation"
          maxLength={5}
          className="min-w-24 text-right text-body text-ink"
          style={TABULAR}
        />
      </FieldRow>
      {errors.map((err) => (
        <Text key={err} accessibilityRole="alert" className="mt-2 text-caption text-danger">
          {SCHEDULE_ERROR_TEXT[err]}
        </Text>
      ))}
    </View>
  );
}

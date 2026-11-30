import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useRepositories } from '@/data/RepositoriesContext';
import { formatTimeOfDay, parseTimeOfDay } from '@/domain/habit/day';
import { validateScheduleInput, type ScheduleInputError } from '@/domain/habit/profileInput';
import { toUtcIso, type Clock } from '@/domain/shared/clock';
import { systemClock } from '@/platform/systemClock';
import { DayScheduleFields } from '@/ui/profile/DayScheduleFields';
import { HabitProfileFields } from '@/ui/profile/HabitProfileFields';
import { DEFAULT_HABIT_PROFILE } from '@/ui/useHabitProfile';

type Props = { clock?: Clock; onDone: () => void };

function PrimaryButton({
  label,
  disabled,
  onPress,
}: {
  label: string;
  disabled?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      className={`h-14 items-center justify-center rounded-2xl bg-primary active:opacity-80 ${
        disabled ? 'opacity-40' : ''
      }`}
    >
      <Text className="text-body font-semibold text-onPrimary">{label}</Text>
    </Pressable>
  );
}

function BackLink({ onPress }: { onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="이전"
      onPress={onPress}
      className="h-12 items-center justify-center active:opacity-60"
    >
      <Text className="text-body text-primary">이전</Text>
    </Pressable>
  );
}

export function OnboardingScreen({ clock = systemClock, onDone }: Props) {
  const { settings } = useRepositories();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [profile, setProfile] = useState(DEFAULT_HABIT_PROFILE);
  const [schedule, setSchedule] = useState({ wake: '07:00', sleep: '23:00' });
  const [errors, setErrors] = useState<ScheduleInputError[]>([]);
  const [saving, setSaving] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);

  const finish = async () => {
    const found = validateScheduleInput(schedule.wake, schedule.sleep);
    setErrors(found);
    if (found.length > 0) return;
    setSaving(true);
    setSaveFailed(false);
    try {
      await settings.set('habitProfile', profile);
      await settings.set('daySchedule', {
        wake: formatTimeOfDay(parseTimeOfDay(schedule.wake)),
        sleep: formatTimeOfDay(parseTimeOfDay(schedule.sleep)),
      });
      await settings.set('onboardingCompletedAt', toUtcIso(clock.now()));
    } catch {
      setSaveFailed(true);
      setSaving(false);
      return;
    }
    onDone();
  };

  return (
    <SafeAreaView className="flex-1 bg-bg">
      <ScrollView className="flex-1" contentContainerClassName="px-5 pb-6 pt-6">
        <Text className="text-caption text-muted" style={{ fontVariant: ['tabular-nums'] }}>
          {`${step} / 3`}
        </Text>

        {step === 1 ? (
          <View className="mt-4">
            <Text className="text-largeTitle font-bold text-ink">Lifecycle Manager</Text>
            <Text className="mt-6 text-body text-ink">흡연 습관을 스스로 줄여 가는 앱이에요.</Text>
            <Text className="mt-3 text-body text-ink">
              감시하지 않아요. 기록은 이 기기에만 남아요.
            </Text>
            <Text className="mt-3 text-body text-ink">
              의료 상담을 대신하지 않아요. 도움이 필요하면 전문가와 이야기해 주세요.
            </Text>
          </View>
        ) : null}

        {step === 2 ? (
          <View className="mt-4">
            <Text className="text-largeTitle font-bold text-ink">평소에 얼마나 피우나요</Text>
            <View className="mt-4 border-t border-line">
              <HabitProfileFields value={profile} onChange={setProfile} />
            </View>
            <Text className="mt-3 text-caption text-muted">
              대략이어도 괜찮아요. 설정에서 바꿀 수 있어요.
            </Text>
          </View>
        ) : null}

        {step === 3 ? (
          <View className="mt-4">
            <Text className="text-largeTitle font-bold text-ink">하루는 언제 시작하나요</Text>
            <View className="mt-4 border-t border-line">
              <DayScheduleFields
                wake={schedule.wake}
                sleep={schedule.sleep}
                onChange={(v) => {
                  setSchedule(v);
                  setErrors([]);
                }}
                errors={errors}
              />
            </View>
            <Text className="mt-3 text-caption text-muted">
              자정이 아니라 잠든 사이에 날짜가 바뀌어요.
            </Text>
            {saveFailed ? (
              <Text accessibilityRole="alert" className="mt-3 text-caption text-muted">
                저장하지 못했어요
              </Text>
            ) : null}
          </View>
        ) : null}

        <View className="mt-8">
          {step === 1 ? <PrimaryButton label="시작하기" onPress={() => setStep(2)} /> : null}
          {step === 2 ? (
            <>
              <PrimaryButton label="다음" onPress={() => setStep(3)} />
              <BackLink onPress={() => setStep(1)} />
            </>
          ) : null}
          {step === 3 ? (
            <>
              <PrimaryButton label="완료" disabled={saving} onPress={() => void finish()} />
              <BackLink onPress={() => setStep(2)} />
            </>
          ) : null}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

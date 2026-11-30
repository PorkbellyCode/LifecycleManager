import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';

import type { HabitProfile, SettingsRepository } from '@/data/settings/SettingsRepository';
import { formatTimeOfDay } from '@/domain/habit/day';
import { readHabitProfile } from '@/ui/useHabitProfile';
import { readDaySchedule } from '@/ui/useDaySchedule';

export type SettingsSummary = {
  /** 저장 안 됐으면 null */
  profile: HabitProfile | null;
  wake: string;
  sleep: string;
  /** 내보낸 적 없으면 null */
  lastExportedAt: Date | null;
};

async function readLastExportedAt(settings: SettingsRepository): Promise<Date | null> {
  try {
    const stored = await settings.get('lastExportedAt');
    if (!stored) return null;
    const at = new Date(stored.value);
    return Number.isNaN(at.getTime()) ? null : at;
  } catch {
    return null;
  }
}

/** 설정 화면에 보일 값. 처음 열릴 때, 다시 포커스될 때, reload() 때 다시 읽는다. */
export function useSettingsSummary(settings: SettingsRepository) {
  const [summary, setSummary] = useState<SettingsSummary | null>(null);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const reload = useCallback(async () => {
    const [profile, schedule, lastExportedAt] = await Promise.all([
      readHabitProfile(settings),
      readDaySchedule(settings),
      readLastExportedAt(settings),
    ]);
    if (!mounted.current) return;
    setSummary({
      profile,
      wake: formatTimeOfDay(schedule.wake),
      sleep: formatTimeOfDay(schedule.sleep),
      lastExportedAt,
    });
  }, [settings]);

  // 처음 진입은 아래 effect가 읽으므로 건너뛰고, 편집 모달에서 돌아올 때 등 다시 포커스될 때만 읽는다
  const firstFocus = useRef(true);
  useFocusEffect(
    useCallback(() => {
      if (firstFocus.current) {
        firstFocus.current = false;
        return;
      }
      void reload();
    }, [reload]),
  );
  useEffect(() => {
    void reload();
  }, [reload]);

  return { summary, reload };
}

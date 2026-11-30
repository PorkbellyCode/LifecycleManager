import type { SettingsRepository } from '@/data/settings/SettingsRepository';
import { DEFAULT_DAY_SCHEDULE, parseTimeOfDay, type DaySchedule } from '@/domain/habit/day';

/** 저장된 기상·취침 설정을 읽는다. 없거나 읽지 못하거나 형식이 틀리면 기본 일정. */
export async function readDaySchedule(settings: SettingsRepository): Promise<DaySchedule> {
  try {
    const stored = await settings.get('daySchedule');
    const value = stored?.value as { wake?: string; sleep?: string } | undefined;
    if (value && typeof value.wake === 'string' && typeof value.sleep === 'string') {
      return { wake: parseTimeOfDay(value.wake), sleep: parseTimeOfDay(value.sleep) };
    }
  } catch {
    // 읽지 못하거나 형식이 틀리면 기본 일정
  }
  return DEFAULT_DAY_SCHEDULE;
}

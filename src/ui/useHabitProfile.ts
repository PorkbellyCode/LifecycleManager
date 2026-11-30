import { MAX_USUAL_QUANTITY, MIN_USUAL_QUANTITY } from '@/domain/habit/profileInput';
import type { SmokingType } from '@/data/records/SmokingRecordRepository';
import type { HabitProfile, SettingsRepository } from '@/data/settings/SettingsRepository';

/** 온보딩 화면의 처음 값 */
export const DEFAULT_HABIT_PROFILE: HabitProfile = { usualDailyQuantity: 10, type: 'cigarette' };

const TYPES: readonly SmokingType[] = ['cigarette', 'heated', 'other'];

/** 저장된 습관 프로필. 없거나 형식이 틀리거나 읽기에 실패하면 null (throw 하지 않는다). */
export async function readHabitProfile(settings: SettingsRepository): Promise<HabitProfile | null> {
  try {
    const stored = await settings.get('habitProfile');
    const v: unknown = stored?.value;
    if (typeof v !== 'object' || v === null) return null;
    const { usualDailyQuantity, type } = v as Record<string, unknown>;
    if (typeof usualDailyQuantity !== 'number') return null;
    if (
      !Number.isInteger(usualDailyQuantity) ||
      usualDailyQuantity < MIN_USUAL_QUANTITY ||
      usualDailyQuantity > MAX_USUAL_QUANTITY
    )
      return null;
    if (typeof type !== 'string' || !TYPES.includes(type as SmokingType)) return null;
    return { usualDailyQuantity, type: type as SmokingType };
  } catch {
    return null;
  }
}

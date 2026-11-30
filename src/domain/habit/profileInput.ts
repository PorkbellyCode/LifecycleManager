import { parseTimeOfDay, type TimeOfDay } from './day';

/** 하루 평균 수량의 범위 (정수) */
export const MIN_USUAL_QUANTITY = 1;
export const MAX_USUAL_QUANTITY = 60;

export type ScheduleInputError = 'wakeFormat' | 'sleepFormat' | 'same';

function tryParse(text: string): TimeOfDay | null {
  try {
    return parseTimeOfDay(text);
  } catch {
    return null;
  }
}

/**
 * 기상·취침 입력칸 검증. 형식이 틀린 칸을 모두 알려 주고,
 * 둘 다 읽히는데 같은 시각이면 'same'. 그 밖의 조합(자정 넘는 취침 등)은 허용한다.
 */
export function validateScheduleInput(wake: string, sleep: string): ScheduleInputError[] {
  const w = tryParse(wake);
  const s = tryParse(sleep);
  const errors: ScheduleInputError[] = [];
  if (!w) errors.push('wakeFormat');
  if (!s) errors.push('sleepFormat');
  if (w && s && w.hour === s.hour && w.minute === s.minute) errors.push('same');
  return errors;
}

/** 반올림한 뒤 MIN~MAX 범위로 맞춘다 */
export function clampUsualQuantity(n: number): number {
  return Math.min(MAX_USUAL_QUANTITY, Math.max(MIN_USUAL_QUANTITY, Math.round(n)));
}

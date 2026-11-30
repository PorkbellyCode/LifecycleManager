import { triggerLabel, typeLabel } from '../../../content/habits/smoking';
import type { SmokingRecord } from '@/data/records/SmokingRecordRepository';
import type { LocalDate } from '@/domain/habit/day';

/** "11월 30일 월요일" */
export function formatDayLabel(day: LocalDate): string {
  return new Date(Date.UTC(day.year, day.month - 1, day.day)).toLocaleDateString('ko-KR', {
    month: 'long',
    day: 'numeric',
    weekday: 'long',
    timeZone: 'UTC',
  });
}

/** "오후 2:05" — 기록 당시 시간대 기준 */
export function formatClock(at: Date, timeZone: string): string {
  return at.toLocaleTimeString('ko-KR', { hour: 'numeric', minute: '2-digit', timeZone });
}

/** 유형(궐련 제외) · 트리거 · 메모 첫 줄. 없으면 빈 문자열. */
export function recordSummary(r: SmokingRecord): string {
  const parts: string[] = [];
  if (r.type !== 'cigarette') parts.push(typeLabel(r.type));
  const trigger = triggerLabel(r.trigger);
  if (trigger) parts.push(trigger);
  const firstLine = r.memo?.split('\n')[0]?.trim();
  if (firstLine) parts.push(firstLine);
  return parts.join(' · ');
}

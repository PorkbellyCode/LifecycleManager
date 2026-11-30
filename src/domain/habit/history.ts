/**
 * 기록을 "하루"별로 묶는다. 순수 TS.
 */
import { addDays, compareLocalDate, dayOf, type DaySchedule, type LocalDate } from './day';

export type DayGroup<T> = { day: LocalDate; total: number; entries: T[] };

const keyOf = (d: LocalDate): number => d.year * 10000 + d.month * 100 + d.day;

/**
 * range의 to부터 from까지 모든 날을 최신순으로 돌려준다 (기록 없는 날 포함).
 * 각 날의 entries는 occurredAt 최신순, total은 quantity 합. 범위 밖 기록은 버린다.
 */
export function groupByDay<T extends { occurredAt: Date; quantity: number }>(
  entries: T[],
  range: { from: LocalDate; to: LocalDate },
  timeZone: string,
  schedule: DaySchedule,
): DayGroup<T>[] {
  const groups = new Map<number, DayGroup<T>>();
  const ordered: DayGroup<T>[] = [];
  for (let day = range.to; compareLocalDate(day, range.from) >= 0; day = addDays(day, -1)) {
    const group: DayGroup<T> = { day, total: 0, entries: [] };
    groups.set(keyOf(day), group);
    ordered.push(group);
  }
  for (const entry of entries) {
    const group = groups.get(keyOf(dayOf(entry.occurredAt, timeZone, schedule)));
    if (!group) continue;
    group.entries.push(entry);
    group.total += entry.quantity;
  }
  for (const group of ordered) {
    group.entries.sort((a, b) => b.occurredAt.getTime() - a.occurredAt.getTime());
  }
  return ordered;
}

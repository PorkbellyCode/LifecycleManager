import { groupByDay } from './history';
import { DEFAULT_DAY_SCHEDULE } from './day';

const SEOUL = 'Asia/Seoul';
const d = (year: number, month: number, day: number) => ({ year, month, day });
const e = (iso: string, quantity: number) => ({ occurredAt: new Date(iso), quantity });
const range = { from: d(2026, 11, 28), to: d(2026, 11, 30) };

describe('groupByDay', () => {
  it('groups days newest first including empty days', () => {
    const g = groupByDay([], range, SEOUL, DEFAULT_DAY_SCHEDULE);
    expect(g.map((x) => x.day.day)).toEqual([30, 29, 28]);
    expect(g.every((x) => x.total === 0 && x.entries.length === 0)).toBe(true);
  });

  it('puts records before boundary into previous day', () => {
    const g = groupByDay([e('2026-11-29T17:30:00Z', 2)], range, SEOUL, DEFAULT_DAY_SCHEDULE);
    const prev = g.find((x) => x.day.day === 29)!;
    expect(prev.total).toBe(2);
    expect(g.find((x) => x.day.day === 30)!.total).toBe(0);
  });

  it('sorts entries newest first and sums quantity', () => {
    const a = e('2026-11-30T00:00:00Z', 1); // 11/30 09:00
    const b = e('2026-11-30T05:00:00Z', 3); // 11/30 14:00
    const g = groupByDay([a, b], range, SEOUL, DEFAULT_DAY_SCHEDULE);
    expect(g[0]!.entries).toEqual([b, a]);
    expect(g[0]!.total).toBe(4);
  });

  it('drops entries outside range', () => {
    const g = groupByDay(
      [e('2026-11-20T03:00:00Z', 1), e('2026-12-05T03:00:00Z', 1)],
      range,
      SEOUL,
      DEFAULT_DAY_SCHEDULE,
    );
    expect(g.reduce((n, x) => n + x.entries.length, 0)).toBe(0);
  });
});

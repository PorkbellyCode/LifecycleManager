import {
  addDays,
  compareLocalDate,
  DEFAULT_DAY_SCHEDULE,
  dayBoundaryMinutes,
  dayOf,
  dayRange,
  isSameLocalDate,
  parseTimeOfDay,
  type DaySchedule,
} from './day';

const SEOUL = 'Asia/Seoul';
const LA = 'America/Los_Angeles';
const t = (hour: number, minute = 0) => ({ hour, minute });
const sched = (sleep: number, wake: number): DaySchedule => ({ sleep: t(sleep), wake: t(wake) });
const d = (year: number, month: number, day: number) => ({ year, month, day });

describe('parseTimeOfDay', () => {
  it('HH:mm 문자열을 읽는다', () => {
    expect(parseTimeOfDay('07:30')).toEqual({ hour: 7, minute: 30 });
  });
  it('잘못된 값은 throw', () => {
    expect(() => parseTimeOfDay('25:00')).toThrow();
    expect(() => parseTimeOfDay('7:60')).toThrow();
    expect(() => parseTimeOfDay('abc')).toThrow();
  });
});

describe('dayBoundaryMinutes', () => {
  it('수면 구간의 한가운데 (분)', () => {
    expect(dayBoundaryMinutes(sched(23, 7))).toBe(180);
    expect(dayBoundaryMinutes(sched(2, 7))).toBe(270);
    expect(dayBoundaryMinutes(sched(22, 6))).toBe(120);
  });
  it('취침 == 기상이면 기상 시각', () => {
    expect(dayBoundaryMinutes(sched(7, 7))).toBe(420);
  });
});

describe('dayOf', () => {
  const late = sched(2, 7); // 경계 04:30
  it('경계 이전 새벽은 전날', () => {
    expect(dayOf(new Date('2026-12-01T01:00+09:00'), SEOUL, late)).toEqual(d(2026, 11, 30));
    expect(dayOf(new Date('2026-12-01T04:29+09:00'), SEOUL, late)).toEqual(d(2026, 11, 30));
  });
  it('경계 시각부터 새 하루', () => {
    expect(dayOf(new Date('2026-12-01T04:30+09:00'), SEOUL, late)).toEqual(d(2026, 12, 1));
  });
  it('같은 날 밤', () => {
    expect(dayOf(new Date('2026-11-30T23:59+09:00'), SEOUL, late)).toEqual(d(2026, 11, 30));
  });
  it('기본 일정', () => {
    expect(dayOf(new Date('2026-12-01T00:30+09:00'), SEOUL, DEFAULT_DAY_SCHEDULE)).toEqual(
      d(2026, 11, 30),
    );
    expect(dayOf(new Date('2026-12-01T09:00+09:00'), SEOUL, DEFAULT_DAY_SCHEDULE)).toEqual(
      d(2026, 12, 1),
    );
  });
  it('연말·월말', () => {
    expect(dayOf(new Date('2027-01-01T01:00+09:00'), SEOUL, DEFAULT_DAY_SCHEDULE)).toEqual(
      d(2026, 12, 31),
    );
    expect(dayOf(new Date('2027-03-01T02:00+09:00'), SEOUL, DEFAULT_DAY_SCHEDULE)).toEqual(
      d(2027, 2, 28),
    );
  });
  it('시간대가 다르면 같은 순간도 다른 하루', () => {
    const at = new Date('2026-12-01T10:00Z');
    expect(dayOf(at, SEOUL, DEFAULT_DAY_SCHEDULE)).toEqual(d(2026, 12, 1));
    expect(dayOf(at, LA, DEFAULT_DAY_SCHEDULE)).toEqual(d(2026, 11, 30));
  });
});

describe('dayRange', () => {
  it('서울 기본 일정', () => {
    const r = dayRange(d(2026, 11, 30), SEOUL, DEFAULT_DAY_SCHEDULE);
    expect(r.start.toISOString()).toBe('2026-11-29T18:00:00.000Z');
    expect(r.end.toISOString()).toBe('2026-11-30T18:00:00.000Z');
  });
  it('서머타임 시작 전날(3/7)은 23시간이고 양 끝이 모두 그 날', () => {
    const r = dayRange(d(2026, 3, 7), LA, DEFAULT_DAY_SCHEDULE);
    expect(r.end.getTime() - r.start.getTime()).toBe(23 * 3600_000);
    expect(dayOf(r.start, LA, DEFAULT_DAY_SCHEDULE)).toEqual(d(2026, 3, 7));
    expect(dayOf(new Date(r.end.getTime() - 1), LA, DEFAULT_DAY_SCHEDULE)).toEqual(d(2026, 3, 7));
  });
  it('경계(03:00)가 전환(02:00) 뒤라 3/8 자체는 24시간', () => {
    const r = dayRange(d(2026, 3, 8), LA, DEFAULT_DAY_SCHEDULE);
    expect(r.end.getTime() - r.start.getTime()).toBe(24 * 3600_000);
    expect(dayOf(new Date(r.end.getTime() - 1), LA, DEFAULT_DAY_SCHEDULE)).toEqual(d(2026, 3, 8));
  });
  it('서머타임 종료일(11/1)은 25시간', () => {
    const r = dayRange(d(2026, 10, 31), LA, DEFAULT_DAY_SCHEDULE);
    expect(r.end.getTime() - r.start.getTime()).toBe(25 * 3600_000);
  });
});

describe('dayOf와 dayRange의 일관성 (서머타임 주간)', () => {
  const weeks = [
    [d(2026, 3, 7), d(2026, 3, 8), d(2026, 3, 9)],
    [d(2026, 10, 31), d(2026, 11, 1), d(2026, 11, 2)],
  ];
  for (const day of weeks.flat()) {
    it(`${day.year}-${day.month}-${day.day}: 구간 양 끝이 그 날에 속한다`, () => {
      const r = dayRange(day, LA, DEFAULT_DAY_SCHEDULE);
      expect(dayOf(r.start, LA, DEFAULT_DAY_SCHEDULE)).toEqual(day);
      expect(dayOf(new Date(r.end.getTime() - 1), LA, DEFAULT_DAY_SCHEDULE)).toEqual(day);
    });
  }
});

describe('날짜 헬퍼', () => {
  it('addDays', () => {
    expect(addDays(d(2026, 12, 31), 1)).toEqual(d(2027, 1, 1));
    expect(addDays(d(2027, 3, 1), -1)).toEqual(d(2027, 2, 28));
  });
  it('compareLocalDate / isSameLocalDate', () => {
    expect(compareLocalDate(d(2026, 11, 30), d(2026, 12, 1))).toBeLessThan(0);
    expect(compareLocalDate(d(2027, 1, 1), d(2026, 12, 31))).toBeGreaterThan(0);
    expect(compareLocalDate(d(2026, 1, 1), d(2026, 1, 1))).toBe(0);
    expect(isSameLocalDate(d(2026, 1, 1), d(2026, 1, 1))).toBe(true);
    expect(isSameLocalDate(d(2026, 1, 1), d(2026, 1, 2))).toBe(false);
  });
});

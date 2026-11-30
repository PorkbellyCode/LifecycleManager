import {
  addDays,
  compareLocalDate,
  DEFAULT_DAY_SCHEDULE,
  dayBoundaryMinutes,
  dayOf,
  dayRange,
  formatTimeOfDay,
  isSameLocalDate,
  localDateTimeToInstant,
  localDateTimeParts,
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
    expect(parseTimeOfDay('7:30')).toEqual({ hour: 7, minute: 30 });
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
  const schedules: [string, DaySchedule][] = [
    ['기본', DEFAULT_DAY_SCHEDULE],
    ['22:00~07:00 (경계 02:30, 봄 틈 안)', sched(22, 7)],
    ['00:00~03:00 (경계 01:30, 가을 겹침 안)', sched(0, 3)],
  ];
  const weeks = [
    [d(2026, 3, 7), d(2026, 3, 8), d(2026, 3, 9)],
    [d(2026, 10, 31), d(2026, 11, 1), d(2026, 11, 2)],
  ];
  for (const [name, schedule] of schedules) {
    for (const week of weeks) {
      it(`${name}: ${week[0]!.month}/${week[0]!.day}~ 구간 양 끝이 그 날이고 이어진다`, () => {
        for (const day of week) {
          const r = dayRange(day, LA, schedule);
          expect(dayOf(r.start, LA, schedule)).toEqual(day);
          expect(dayOf(new Date(r.end.getTime() - 1), LA, schedule)).toEqual(day);
          expect(r.end.getTime()).toBeGreaterThan(r.start.getTime());
          expect(r.end.getTime()).toBe(dayRange(addDays(day, 1), LA, schedule).start.getTime());
        }
      });
    }
  }
  it('봄 틈에 걸친 경계는 틈 직후(03:00 PDT)로 푼다', () => {
    const r = dayRange(d(2026, 3, 8), LA, sched(22, 7));
    expect(r.start.toISOString()).toBe('2026-03-08T10:00:00.000Z');
  });
  it('가을 겹침에 걸친 경계는 이른 순간(PDT)으로 푼다', () => {
    const r = dayRange(d(2026, 11, 1), LA, sched(0, 3));
    expect(r.start.toISOString()).toBe('2026-11-01T08:30:00.000Z');
  });
});

describe('localDateTimeParts 검증', () => {
  it('Intl이 날짜 조각을 주지 않으면 0 대신 throw', () => {
    const spy = jest
      .spyOn(Intl, 'DateTimeFormat')
      .mockReturnValue({ formatToParts: () => [] } as never);
    // 포매터 캐시를 피하려고 이 테스트만 쓰는 시간대 이름을 쓴다
    expect(() => localDateTimeParts(new Date(0), 'Test/Broken')).toThrow(
      '시간대 날짜를 읽지 못했어요: Test/Broken',
    );
    spy.mockRestore();
  });
});

describe('Intl 24시간제 확인', () => {
  it('12시간제로 읽는 엔진이면 틀린 날짜 대신 실패한다', () => {
    const spy = jest.spyOn(Intl, 'DateTimeFormat').mockReturnValue({
      // UTC 13:30을 12시간제로 "1:30"으로 돌려주는 엔진 흉내
      formatToParts: () => [
        { type: 'year', value: '2020' },
        { type: 'month', value: '1' },
        { type: 'day', value: '1' },
        { type: 'hour', value: '1' },
        { type: 'minute', value: '30' },
      ],
    } as never);
    expect(() => localDateTimeParts(new Date(0), 'Test/TwelveHour')).toThrow(
      '시간대 날짜를 읽지 못했어요: Test/TwelveHour',
    );
    spy.mockRestore();
  });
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

describe('localDateTimeToInstant', () => {
  it('서울 현지 날짜·시각을 순간으로 바꾼다', () => {
    expect(localDateTimeToInstant(d(2026, 11, 30), t(1, 30), SEOUL).toISOString()).toBe(
      '2026-11-29T16:30:00.000Z',
    );
  });
  it('봄 전환의 틈은 틈 직후 첫 순간', () => {
    expect(localDateTimeToInstant(d(2026, 3, 8), t(2, 30), LA).toISOString()).toBe(
      '2026-03-08T10:00:00.000Z',
    );
  });
});

describe('formatTimeOfDay', () => {
  it('두 자리로 맞춘다', () => {
    expect(formatTimeOfDay({ hour: 7, minute: 5 })).toBe('07:05');
  });
});

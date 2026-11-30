/**
 * 하루 경계 계산. 순수 TS.
 * "하루"는 자정이 아니라 사용자의 취침→기상 사이 수면 구간의 한가운데를 기준으로 나뉜다.
 * 날짜를 문자열로 비교하지 않고 LocalDate 값으로 다룬다.
 */

export type TimeOfDay = { hour: number; minute: number };
export type DaySchedule = { wake: TimeOfDay; sleep: TimeOfDay };
/** 달력 날짜. month는 1~12. */
export type LocalDate = { year: number; month: number; day: number };

const MINUTE_MS = 60_000;
const DAY_MS = 86_400_000;
const DAY_MINUTES = 1440;

/** 일정이 설정되지 않았을 때의 기본값. */
export const DEFAULT_DAY_SCHEDULE: DaySchedule = {
  wake: { hour: 7, minute: 0 },
  sleep: { hour: 23, minute: 0 },
};

/** "07:30" → { hour: 7, minute: 30 }. 형식이 틀리거나 범위를 벗어나면 throw. */
export function parseTimeOfDay(text: string): TimeOfDay {
  const m = /^(\d{1,2}):(\d{2})$/.exec(text);
  if (!m) throw new Error(`잘못된 시각 형식: ${text}`);
  const hour = Number(m[1]);
  const minute = Number(m[2]);
  if (hour > 23 || minute > 59) throw new Error(`시각 범위를 벗어났어요: ${text}`);
  return { hour, minute };
}

const toMinutes = (t: TimeOfDay): number => t.hour * 60 + t.minute;

/**
 * 하루가 바뀌는 시각(자정 기준 분, 0~1439).
 * 취침→기상 수면 구간의 한가운데이며 자정을 넘으면 넘는 대로 계산한다.
 * 취침 == 기상이면 기상 시각.
 */
export function dayBoundaryMinutes(schedule: DaySchedule): number {
  const sleep = toMinutes(schedule.sleep);
  const wake = toMinutes(schedule.wake);
  const span = (((wake - sleep) % DAY_MINUTES) + DAY_MINUTES) % DAY_MINUTES;
  if (span === 0) return wake;
  return Math.floor(sleep + span / 2) % DAY_MINUTES;
}

const formatters = new Map<string, Intl.DateTimeFormat>();

const FORMAT_OPTIONS: Intl.DateTimeFormatOptions = {
  hourCycle: 'h23',
  // hour12가 hourCycle보다 우선하는 엔진이 있어 둘 다 24시간제로 맞춘다.
  // 자정을 24로 찍는 엔진도 있어 아래에서 % 24를 한다.
  hour12: false,
  year: 'numeric',
  month: 'numeric',
  day: 'numeric',
  hour: 'numeric',
  minute: 'numeric',
};

/** 포매터가 돌려준 조각을 숫자로 모은다. 빠진 조각은 NaN. */
function readParts(f: Intl.DateTimeFormat, instant: Date) {
  const out = { year: NaN, month: NaN, day: NaN, hour: NaN, minute: NaN };
  for (const p of f.formatToParts(instant)) {
    if (
      p.type === 'year' ||
      p.type === 'month' ||
      p.type === 'day' ||
      p.type === 'hour' ||
      p.type === 'minute'
    ) {
      out[p.type] = Number(p.value);
    }
  }
  return { ...out, hour: out.hour % 24 };
}

/**
 * 이 기기의 Intl이 24시간제로 읽는지 알려진 순간(UTC 13:30)으로 확인한다.
 * 12시간제로 읽으면 오후 기록이 조용히 전날로 들어가므로, 틀린 개수를 보여주느니 실패시킨다.
 */
function assertTwentyFourHour(timeZone: string): void {
  const probe = readParts(
    new Intl.DateTimeFormat('en-US', { ...FORMAT_OPTIONS, timeZone: 'UTC' }),
    new Date(Date.UTC(2020, 0, 1, 13, 30)),
  );
  if (probe.hour !== 13 || probe.minute !== 30) {
    throw new Error(`시간대 날짜를 읽지 못했어요: ${timeZone}`);
  }
}

function formatterFor(timeZone: string): Intl.DateTimeFormat {
  let f = formatters.get(timeZone);
  if (!f) {
    assertTwentyFourHour(timeZone);
    f = new Intl.DateTimeFormat('en-US', { ...FORMAT_OPTIONS, timeZone });
    formatters.set(timeZone, f);
  }
  return f;
}

/** 순간을 해당 시간대의 현지 날짜·시각으로 푼다. */
export function localDateTimeParts(instant: Date, timeZone: string): LocalDate & TimeOfDay {
  const out = readParts(formatterFor(timeZone), instant);
  const hour = out.hour;
  // 조각이 빠졌거나 범위를 벗어나면 0으로 두지 않고 실패시킨다 (엉뚱한 날짜로 저장되는 것을 막는다)
  if (
    !(out.year > 0) ||
    !(out.month >= 1 && out.month <= 12) ||
    !(out.day >= 1 && out.day <= 31) ||
    !(hour >= 0 && hour <= 23) ||
    !(out.minute >= 0 && out.minute <= 59)
  ) {
    throw new Error(`시간대 날짜를 읽지 못했어요: ${timeZone}`);
  }
  return { year: out.year, month: out.month, day: out.day, hour, minute: out.minute };
}

// 서머타임 가을 전환의 반복되는 한 시간에는 dayOf와 dayRange 소속이 최대 한 시간 어긋날 수 있다 (한국은 서머타임 없음).
/** 순간이 속한 "하루". 현지 시각이 경계 시각 이전이면 전날, 아니면 그 날짜. */
export function dayOf(instant: Date, timeZone: string, schedule: DaySchedule): LocalDate {
  const p = localDateTimeParts(instant, timeZone);
  const date = { year: p.year, month: p.month, day: p.day };
  return toMinutes(p) < dayBoundaryMinutes(schedule) ? addDays(date, -1) : date;
}

/** 현지 시각이 UTC였다면 가리킬 ms 값. */
function localAsUtcMs(instant: Date, timeZone: string): number {
  const p = localDateTimeParts(instant, timeZone);
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute);
}

/**
 * 현지 (날짜, 분) → 순간.
 * 겹치는 시각(가을 전환)은 이른 순간, 존재하지 않는 시각(봄 전환의 틈)은 틈 직후 첫 순간으로 푼다.
 */
function zonedToInstant(day: LocalDate, minutes: number, timeZone: string): Date {
  const asUtc = Date.UTC(day.year, day.month - 1, day.day, 0, minutes);
  const offsetAt = (ms: number) => localAsUtcMs(new Date(ms), timeZone) - ms;
  // 전후 하루의 오프셋이 전환 전·후 오프셋이다.
  const offsets = [offsetAt(asUtc - DAY_MS), offsetAt(asUtc + DAY_MS)];
  const valid = offsets
    .map((o) => asUtc - o)
    .filter((t) => localAsUtcMs(new Date(t), timeZone) === asUtc);
  if (valid.length > 0) return new Date(Math.min(...valid));
  // 틈: 현지 시각이 asUtc 미만인 순간(lo)과 이상인 순간(hi) 사이에서 전환 순간을 찾는다.
  let lo = asUtc - Math.max(...offsets);
  let hi = asUtc - Math.min(...offsets);
  while (hi - lo > MINUTE_MS) {
    const mid = lo + Math.floor((hi - lo) / (2 * MINUTE_MS)) * MINUTE_MS;
    if (localAsUtcMs(new Date(mid), timeZone) >= asUtc) hi = mid;
    else lo = mid;
  }
  return new Date(hi);
}

/** 현지 날짜·시각 → 순간. 겹치는 시각은 이른 순간, 존재하지 않는 시각은 틈 직후 첫 순간. */
export function localDateTimeToInstant(date: LocalDate, time: TimeOfDay, timeZone: string): Date {
  return zonedToInstant(date, toMinutes(time), timeZone);
}

/** { hour: 7, minute: 5 } → "07:05". */
export function formatTimeOfDay(t: TimeOfDay): string {
  return `${String(t.hour).padStart(2, '0')}:${String(t.minute).padStart(2, '0')}`;
}

/** 그 "하루"의 [start, end) 구간. */
export function dayRange(
  day: LocalDate,
  timeZone: string,
  schedule: DaySchedule,
): { start: Date; end: Date } {
  const boundary = dayBoundaryMinutes(schedule);
  return {
    start: zonedToInstant(day, boundary, timeZone),
    end: zonedToInstant(addDays(day, 1), boundary, timeZone),
  };
}

export function isSameLocalDate(a: LocalDate, b: LocalDate): boolean {
  return compareLocalDate(a, b) === 0;
}

/** 앞이 더 이르면 음수, 같으면 0, 늦으면 양수. */
export function compareLocalDate(a: LocalDate, b: LocalDate): number {
  return a.year - b.year || a.month - b.month || a.day - b.day;
}

export function addDays(day: LocalDate, n: number): LocalDate {
  const d = new Date(Date.UTC(day.year, day.month - 1, day.day + n));
  return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate() };
}

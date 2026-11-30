import { FixedClock, systemClock, toUtcIso } from './clock';

describe('FixedClock', () => {
  it('항상 주어진 시각을 돌려준다', () => {
    const clock = new FixedClock(new Date('2026-11-30T09:00:00+09:00'));
    expect(clock.now().toISOString()).toBe('2026-11-30T00:00:00.000Z');
    expect(clock.now().toISOString()).toBe('2026-11-30T00:00:00.000Z');
  });

  it('advance로 시간을 앞으로 돌린다', () => {
    const clock = new FixedClock(new Date('2026-11-30T00:00:00Z'));
    clock.advance(90 * 60 * 1000);
    expect(clock.now().toISOString()).toBe('2026-11-30T01:30:00.000Z');
  });

  it('돌려준 Date를 바꿔도 내부 시각은 그대로다', () => {
    const clock = new FixedClock(new Date('2026-11-30T00:00:00Z'));
    clock.now().setFullYear(2000);
    expect(clock.now().getUTCFullYear()).toBe(2026);
  });
});

describe('SystemClock', () => {
  it('지금 시각을 Date로 준다', () => {
    const before = new Date().getTime();
    const now = systemClock.now().getTime();
    expect(now).toBeGreaterThanOrEqual(before);
  });
});

describe('toUtcIso', () => {
  it('저장용 UTC ISO 문자열로 바꾼다', () => {
    expect(toUtcIso(new Date('2026-11-30T09:00:00+09:00'))).toBe('2026-11-30T00:00:00.000Z');
  });
});

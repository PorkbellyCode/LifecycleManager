import { FixedClock } from './clock';
import { SequentialIdGenerator, UuidV7Generator, uuidV7Timestamp } from './id';
import { SeededRandom } from './random';

const UUID_V7 = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

describe('UuidV7Generator', () => {
  it('UUID v7 형식을 낸다', () => {
    const ids = new UuidV7Generator(
      new FixedClock(new Date('2026-11-30T00:00:00Z')),
      new SeededRandom(1),
    );
    expect(ids.next()).toMatch(UUID_V7);
  });

  it('앞 48비트에 생성 시각(ms)을 담는다', () => {
    const at = new Date('2026-11-30T12:34:56.789Z');
    const ids = new UuidV7Generator(new FixedClock(at), new SeededRandom(1));
    expect(uuidV7Timestamp(ids.next()).toISOString()).toBe(at.toISOString());
  });

  it('같은 ms 안에서 여러 번 만들어도 겹치지 않고 순서대로 정렬된다', () => {
    const ids = new UuidV7Generator(
      new FixedClock(new Date('2026-11-30T00:00:00Z')),
      new SeededRandom(9),
    );
    const made = Array.from({ length: 5000 }, () => ids.next());
    expect(new Set(made).size).toBe(made.length);
    expect([...made].sort()).toEqual(made);
  });

  it('시간이 흐르면 뒤에 만든 ID가 문자열로도 더 크다', () => {
    const clock = new FixedClock(new Date('2026-11-30T00:00:00Z'));
    const ids = new UuidV7Generator(clock, new SeededRandom(3));
    const first = ids.next();
    clock.advance(1);
    const second = ids.next();
    expect(second > first).toBe(true);
  });

  it('시계가 뒤로 가도 순서를 지킨다', () => {
    const clock = new FixedClock(new Date('2026-11-30T00:00:01Z'));
    const ids = new UuidV7Generator(clock, new SeededRandom(3));
    const first = ids.next();
    clock.advance(-1000);
    expect(ids.next() > first).toBe(true);
  });
});

describe('SequentialIdGenerator', () => {
  it('테스트용으로 예측 가능한 ID를 낸다', () => {
    const ids = new SequentialIdGenerator('log');
    expect([ids.next(), ids.next()]).toEqual(['log-1', 'log-2']);
  });
});

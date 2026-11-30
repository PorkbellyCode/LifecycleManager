import { SeededRandom, SequenceRandom, randomInt } from './random';

describe('SeededRandom', () => {
  it('같은 시드면 같은 수열을 낸다', () => {
    const a = new SeededRandom(42);
    const b = new SeededRandom(42);
    const seqA = Array.from({ length: 5 }, () => a.next());
    const seqB = Array.from({ length: 5 }, () => b.next());
    expect(seqA).toEqual(seqB);
  });

  it('시드가 다르면 수열이 다르다', () => {
    expect(new SeededRandom(1).next()).not.toBe(new SeededRandom(2).next());
  });

  it('항상 0 이상 1 미만이다', () => {
    const r = new SeededRandom(7);
    for (let i = 0; i < 1000; i++) {
      const v = r.next();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });

  it('시드를 기억한다 (뽑기 결과 재현용)', () => {
    expect(new SeededRandom(123).seed).toBe(123);
  });
});

describe('SequenceRandom', () => {
  it('주어진 값을 차례로 돌려주고 끝나면 처음부터 반복한다', () => {
    const r = new SequenceRandom([0.1, 0.5]);
    expect([r.next(), r.next(), r.next()]).toEqual([0.1, 0.5, 0.1]);
  });

  it('범위를 벗어난 값은 거부한다', () => {
    expect(() => new SequenceRandom([1])).toThrow();
    expect(() => new SequenceRandom([])).toThrow();
  });
});

describe('randomInt', () => {
  it('min 이상 max 미만의 정수를 낸다', () => {
    expect(randomInt(new SequenceRandom([0]), 3, 6)).toBe(3);
    expect(randomInt(new SequenceRandom([0.999999]), 3, 6)).toBe(5);
    expect(randomInt(new SequenceRandom([0.5]), 0, 10)).toBe(5);
  });

  it('범위가 비면 에러', () => {
    expect(() => randomInt(new SequenceRandom([0.5]), 5, 5)).toThrow();
  });
});

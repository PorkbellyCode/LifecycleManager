/**
 * 난수 인터페이스. 0 이상 1 미만의 수를 낸다.
 * 도메인 코드는 Math.random()을 직접 부르지 않고 Random을 주입받는다 (CLAUDE.md).
 * 뽑기처럼 결과를 다시 계산해야 하는 곳은 SeededRandom을 쓰고 시드를 함께 저장한다.
 */
export interface Random {
  next(): number;
}

/**
 * 시드 고정 난수 (mulberry32). 같은 시드면 어느 기기에서든 같은 수열이 나온다.
 * 2부에서 서버가 뽑기 결과를 검증할 때 이 성질을 쓴다 (IMPLEMENTATION_PLAN 7.1).
 */
export class SeededRandom implements Random {
  readonly seed: number;
  private state: number;

  constructor(seed: number) {
    this.seed = seed >>> 0;
    this.state = this.seed;
  }

  next(): number {
    this.state = (this.state + 0x6d2b79f5) >>> 0;
    let t = this.state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
}

/** 테스트용: 정해 둔 값을 차례로 돌려준다. 끝까지 쓰면 처음부터 반복. */
export class SequenceRandom implements Random {
  private index = 0;

  constructor(private readonly values: readonly number[]) {
    if (values.length === 0) throw new Error('SequenceRandom: 값이 하나 이상 필요합니다');
    for (const v of values) {
      if (!(v >= 0 && v < 1)) throw new Error(`SequenceRandom: 0 이상 1 미만이어야 합니다 (${v})`);
    }
  }

  next(): number {
    const value = this.values[this.index % this.values.length]!;
    this.index += 1;
    return value;
  }
}

/** min 이상 maxExclusive 미만의 정수. */
export function randomInt(random: Random, min: number, maxExclusive: number): number {
  if (!(maxExclusive > min))
    throw new Error(`randomInt: 범위가 비었습니다 (${min}..${maxExclusive})`);
  return min + Math.floor(random.next() * (maxExclusive - min));
}

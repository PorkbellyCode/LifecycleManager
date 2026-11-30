import type { Clock } from './clock';
import { randomInt, type Random } from './random';

/**
 * 새 행의 ID를 만드는 인터페이스.
 * 자동 증가 숫자 대신 문자열 UUID를 써서 2부에서 서버에 올려도 충돌하지 않게 한다 (IMPLEMENTATION_PLAN 7.1).
 */
export interface IdGenerator {
  next(): string;
}

const MAX_SEQ = 0xfff;

/**
 * UUID v7 (RFC 9562): 앞 48비트가 생성 시각(ms)이라 문자열로 정렬하면 만든 순서가 된다.
 * 같은 ms 안에서는 12비트 카운터를 올려 순서를 지키고, 시계가 뒤로 가도 앞 ID보다 작아지지 않는다.
 */
export class UuidV7Generator implements IdGenerator {
  private lastMs = -1;
  private seq = 0;

  constructor(
    private readonly clock: Clock,
    private readonly random: Random,
  ) {}

  next(): string {
    let ms = Math.max(this.clock.now().getTime(), this.lastMs);
    if (ms === this.lastMs) {
      this.seq += 1;
      if (this.seq > MAX_SEQ) {
        ms += 1;
        this.seq = this.freshSeq();
      }
    } else {
      this.seq = this.freshSeq();
    }
    this.lastMs = ms;

    const time = ms.toString(16).padStart(12, '0');
    const variant = (0x8000 | randomInt(this.random, 0, 0x4000)).toString(16);
    const tail = [0, 1, 2].map(() => this.hex16()).join('');
    return [
      time.slice(0, 8),
      time.slice(8, 12),
      '7' + this.seq.toString(16).padStart(3, '0'),
      variant,
      tail,
    ].join('-');
  }

  /** 새 ms의 카운터 시작값. 절반 아래에서 시작해 같은 ms에 2048개 이상 만들 여유를 둔다. */
  private freshSeq(): number {
    return randomInt(this.random, 0, 0x800);
  }

  private hex16(): string {
    return randomInt(this.random, 0, 0x10000).toString(16).padStart(4, '0');
  }
}

/** UUID v7에 담긴 생성 시각. */
export function uuidV7Timestamp(id: string): Date {
  const hex = id.replace(/-/g, '').slice(0, 12);
  return new Date(parseInt(hex, 16));
}

/** 테스트용: prefix-1, prefix-2 … 처럼 예측 가능한 ID. */
export class SequentialIdGenerator implements IdGenerator {
  private count = 0;

  constructor(private readonly prefix = 'id') {}

  next(): string {
    this.count += 1;
    return `${this.prefix}-${this.count}`;
  }
}

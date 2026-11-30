/**
 * 현재 시각을 주는 인터페이스.
 * 도메인 코드는 Date.now()를 직접 부르지 않고 Clock을 주입받는다 (CLAUDE.md).
 */
export interface Clock {
  now(): Date;
}

/** 테스트용: 항상 같은 시각을 돌려주는 Clock. advance로 시간을 앞으로 돌릴 수 있다. */
export class FixedClock implements Clock {
  private current: Date;

  constructor(start: Date) {
    this.current = new Date(start.getTime());
  }

  now(): Date {
    return new Date(this.current.getTime());
  }

  advance(ms: number): void {
    this.current = new Date(this.current.getTime() + ms);
  }
}

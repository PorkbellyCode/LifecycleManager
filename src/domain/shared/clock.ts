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

/** 실제 기기 시각. 앱 조립 지점(src/data, src/app)에서만 주입한다. */
export const systemClock: Clock = {
  now: () => new Date(),
};

/**
 * DB 저장용 시각 문자열. 항상 UTC ISO 8601 (예: 2026-11-30T00:00:00.000Z).
 * 화면 표시·"하루" 계산은 이 문자열이 아니라 Date와 사용자 시간대로 한다.
 */
export function toUtcIso(date: Date): string {
  return date.toISOString();
}

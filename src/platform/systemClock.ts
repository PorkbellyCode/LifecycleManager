import type { Clock } from '@/domain/shared/clock';

/** 실제 기기 시각. 앱 조립 지점(src/data의 DataProvider 등)에서만 주입한다. */
export const systemClock: Clock = {
  now: () => new Date(),
};

import type { Random } from '@/domain/shared/random';

/**
 * 기기 난수. ID 생성 등 재현이 필요 없는 곳에 쓴다.
 * 뽑기처럼 결과를 다시 계산해야 하는 곳은 SeededRandom + 저장한 시드를 쓴다 (W12).
 */
export const systemRandom: Random = {
  next: () => Math.random(),
};

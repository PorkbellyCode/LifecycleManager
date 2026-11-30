// content/ 는 src/ 밖이라 `@/` alias가 없다. 상대 경로로 타입만 가져온다.
import type { SmokingType } from '../../src/data/records/SmokingRecordRepository';

/** 흡연 트리거 선택지. 순서 고정. 한 기록에 하나 또는 없음. */
export const SMOKING_TRIGGERS: readonly { key: string; label: string }[] = [
  { key: 'habit', label: '습관' },
  { key: 'stress', label: '스트레스' },
  { key: 'after_meal', label: '식후' },
  { key: 'coffee', label: '커피' },
  { key: 'work', label: '업무' },
  { key: 'social', label: '사교' },
  { key: 'craving', label: '갈망' },
  { key: 'other', label: '기타' },
];

export const SMOKING_TYPES: readonly { key: SmokingType; label: string }[] = [
  { key: 'cigarette', label: '궐련' },
  { key: 'heated', label: '가열식' },
  { key: 'other', label: '기타' },
];

/** 트리거 키의 이름. 모르는 키는 키 그대로, null은 null. */
export function triggerLabel(key: string | null): string | null {
  if (key === null) return null;
  return SMOKING_TRIGGERS.find((t) => t.key === key)?.label ?? key;
}

export function typeLabel(type: SmokingType): string {
  return SMOKING_TYPES.find((t) => t.key === type)?.label ?? type;
}

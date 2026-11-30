export type SmokingType = 'cigarette' | 'heated' | 'other';

export type SmokingRecord = {
  id: string;
  occurredAt: Date;
  recordedAt: Date;
  timeZone: string;
  quantity: number;
  type: SmokingType;
  trigger: string | null;
  memo: string | null;
};

export type NewSmokingRecord = {
  /** 기본: 지금 */
  occurredAt?: Date;
  /** 기본: 1 */
  quantity?: number;
  /** 기본: 'cigarette' */
  type?: SmokingType;
  /** 기록 당시 사용자 시간대 (IANA 이름) */
  timeZone: string;
  trigger?: string | null;
  memo?: string | null;
};

/** 고칠 값만 담는다. 빠진 필드는 그대로 둔다 (trigger·memo는 null로 비울 수 있다). */
export type SmokingRecordPatch = {
  occurredAt?: Date;
  timeZone?: string;
  quantity?: number;
  type?: SmokingType;
  trigger?: string | null;
  memo?: string | null;
};

/** 고치기 전 값 한 건 (수정 이력) */
export type SmokingRecordRevision = {
  id: string;
  logId: string;
  /** 고친 시각 */
  revisedAt: Date;
  before: Omit<SmokingRecord, 'id' | 'recordedAt'>;
};

/** 없거나 지운 기록을 고치려 할 때 */
export class RecordNotFoundError extends Error {
  constructor(id: string) {
    super(`기록을 찾을 수 없어요: ${id}`);
    this.name = 'RecordNotFoundError';
  }
}

export interface SmokingRecordRepository {
  add(input: NewSmokingRecord): Promise<SmokingRecord>;
  /** [start, end) 범위, 삭제한 기록 제외, occurredAt 오름차순 */
  listBetween(start: Date, end: Date): Promise<SmokingRecord[]>;
  /** 행을 지우지 않고 deleted_at·updated_at만 지금으로 채운다 */
  softDelete(id: string): Promise<void>;
  /** 지운 기록이나 없는 id는 null */
  findById(id: string): Promise<SmokingRecord | null>;
  /**
   * 바뀌기 전 값을 이력으로 남기고 고친다. 없거나 지운 기록이면 RecordNotFoundError.
   * 빈 patch이거나 값이 모두 같으면 이력 없이 그대로 돌려준다.
   */
  update(id: string, patch: SmokingRecordPatch): Promise<SmokingRecord>;
  /** 한 기록의 수정 이력, 오래된 것부터 (테스트·내보내기용) */
  listRevisions(id: string): Promise<SmokingRecordRevision[]>;
}

/** 흡연 습관의 habit id. 화면이 스키마를 직접 import하지 않도록 여기서 다시 내보낸다. */
export { SMOKING_HABIT_ID } from './habitIds';

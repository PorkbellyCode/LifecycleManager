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
};

export interface SmokingRecordRepository {
  add(input: NewSmokingRecord): Promise<SmokingRecord>;
  /** [start, end) 범위, 삭제한 기록 제외, occurredAt 오름차순 */
  listBetween(start: Date, end: Date): Promise<SmokingRecord[]>;
  /** 행을 지우지 않고 deleted_at·updated_at만 지금으로 채운다 */
  softDelete(id: string): Promise<void>;
}

/** 흡연 습관의 habit id. 화면이 스키마를 직접 import하지 않도록 여기서 다시 내보낸다. */
export { SMOKING_HABIT_ID } from '../schema/habit';

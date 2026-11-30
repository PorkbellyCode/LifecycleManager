import { toUtcIso, type Clock } from '@/domain/shared/clock';
import type { IdGenerator } from '@/domain/shared/id';

import type { KeyValueStorage } from '../settings/KeyValueSettingsRepository';
import {
  RecordNotFoundError,
  type NewSmokingRecord,
  type SmokingRecord,
  type SmokingRecordPatch,
  type SmokingRecordRepository,
  type SmokingRecordRevision,
  type SmokingType,
} from './SmokingRecordRepository';

export const RECORDS_KEY = 'lifecycle.records.v1';
export const REVISIONS_KEY = 'lifecycle.recordRevisions.v1';

/** 저장되는 수정 이력 한 건. before의 occurredAt은 UTC ISO 문자열. */
export type StoredRevision = {
  id: string;
  logId: string;
  createdAt: string;
  before: {
    occurredAt: string;
    timeZone: string;
    quantity: number;
    type: SmokingType;
    trigger: string | null;
    memo: string | null;
  };
};

/** 저장되는 한 건. 시각은 모두 UTC ISO 문자열. 삭제한 기록도 남는다. */
export type StoredRecord = {
  id: string;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
  occurredAt: string;
  recordedAt: string;
  timeZone: string;
  quantity: number;
  type: SmokingType;
  trigger: string | null;
  memo: string | null;
};

/**
 * 웹 미리보기용 기록 저장소 (브라우저 localStorage, JSON 배열 하나).
 * SqliteSmokingRecordRepository와 같은 동작을 한다. 이유는 KeyValueSettingsRepository 주석 참고.
 */
export class KeyValueSmokingRecordRepository implements SmokingRecordRepository {
  constructor(
    private readonly storage: KeyValueStorage,
    private readonly clock: Clock,
    private readonly ids: IdGenerator,
  ) {}

  async add(input: NewSmokingRecord): Promise<SmokingRecord> {
    const now = this.clock.now();
    const nowIso = toUtcIso(now);
    const record: SmokingRecord = {
      id: this.ids.next(),
      occurredAt: input.occurredAt ?? now,
      recordedAt: now,
      timeZone: input.timeZone,
      quantity: input.quantity ?? 1,
      type: input.type ?? 'cigarette',
      trigger: input.trigger ?? null,
      memo: input.memo ?? null,
    };
    const all = this.load();
    all.push({
      id: record.id,
      createdAt: nowIso,
      updatedAt: nowIso,
      deletedAt: null,
      occurredAt: toUtcIso(record.occurredAt),
      recordedAt: nowIso,
      timeZone: record.timeZone,
      quantity: record.quantity,
      type: record.type,
      trigger: record.trigger,
      memo: record.memo,
    });
    this.save(all);
    return record;
  }

  async listBetween(start: Date, end: Date): Promise<SmokingRecord[]> {
    // toUtcIso는 항상 같은 길이라 문자열 순서가 시간 순서와 같다 (Sqlite 구현과 동일).
    const from = toUtcIso(start);
    const to = toUtcIso(end);
    return this.load()
      .filter((r) => r.deletedAt === null && r.occurredAt >= from && r.occurredAt < to)
      .sort((a, b) =>
        a.occurredAt === b.occurredAt
          ? a.id < b.id
            ? -1
            : a.id > b.id
              ? 1
              : 0
          : a.occurredAt < b.occurredAt
            ? -1
            : 1,
      )
      .map(toRecord);
  }

  async findById(id: string): Promise<SmokingRecord | null> {
    const found = this.load().find((r) => r.id === id && r.deletedAt === null);
    return found ? toRecord(found) : null;
  }

  async update(id: string, patch: SmokingRecordPatch): Promise<SmokingRecord> {
    const all = this.load();
    const target = all.find((r) => r.id === id && r.deletedAt === null);
    if (!target) throw new RecordNotFoundError(id);
    const current = toRecord(target);

    const next = {
      occurredAt: patch.occurredAt ?? current.occurredAt,
      timeZone: patch.timeZone ?? current.timeZone,
      quantity: patch.quantity ?? current.quantity,
      type: patch.type ?? current.type,
      trigger: patch.trigger !== undefined ? patch.trigger : current.trigger,
      memo: patch.memo !== undefined ? patch.memo : current.memo,
    };
    const unchanged =
      next.occurredAt.getTime() === current.occurredAt.getTime() &&
      next.timeZone === current.timeZone &&
      next.quantity === current.quantity &&
      next.type === current.type &&
      next.trigger === current.trigger &&
      next.memo === current.memo;
    if (unchanged) return current;

    const nowIso = toUtcIso(this.clock.now());
    // 이력을 먼저 저장한다: 이력만 남고 수정이 빠지는 쪽이 값을 잃는 쪽보다 낫다.
    const nextOccurredAtIso = toUtcIso(next.occurredAt); // 잘못된 날짜면 리비전을 쓰기 전에 던진다
    const revisions = this.loadRevisions();
    revisions.push({
      id: this.ids.next(),
      logId: id,
      createdAt: nowIso,
      before: {
        occurredAt: target.occurredAt,
        timeZone: target.timeZone,
        quantity: target.quantity,
        type: target.type,
        trigger: target.trigger,
        memo: target.memo,
      },
    });
    this.storage.setItem(REVISIONS_KEY, JSON.stringify(revisions));

    target.updatedAt = nowIso;
    target.occurredAt = nextOccurredAtIso;
    target.timeZone = next.timeZone;
    target.quantity = next.quantity;
    target.type = next.type;
    target.trigger = next.trigger;
    target.memo = next.memo;
    this.save(all);
    return { ...current, ...next };
  }

  async listRevisions(id: string): Promise<SmokingRecordRevision[]> {
    // 저장 순서가 곧 수정 순서다 (같은 시각에 고쳐도 순서 유지)
    return this.loadRevisions()
      .filter((r) => r.logId === id)
      .map((r) => ({
        id: r.id,
        logId: r.logId,
        revisedAt: new Date(r.createdAt),
        before: {
          occurredAt: new Date(r.before.occurredAt),
          timeZone: r.before.timeZone,
          quantity: r.before.quantity,
          type: r.before.type,
          trigger: r.before.trigger,
          memo: r.before.memo,
        },
      }));
  }

  async softDelete(id: string): Promise<void> {
    const now = toUtcIso(this.clock.now());
    const all = this.load();
    const target = all.find((r) => r.id === id);
    // 이미 지운 기록은 처음 지운 시각을 그대로 둔다
    if (!target || target.deletedAt !== null) return;
    target.deletedAt = now;
    target.updatedAt = now;
    this.save(all);
  }

  /** 깨진 값이면 빈 목록으로 본다 */
  private load(): StoredRecord[] {
    const raw = this.storage.getItem(RECORDS_KEY);
    if (raw == null) return [];
    try {
      const parsed: unknown = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as StoredRecord[]) : [];
    } catch {
      return [];
    }
  }

  private loadRevisions(): StoredRevision[] {
    const raw = this.storage.getItem(REVISIONS_KEY);
    if (raw == null) return [];
    try {
      const parsed: unknown = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as StoredRevision[]) : [];
    } catch {
      return [];
    }
  }

  private save(all: StoredRecord[]): void {
    this.storage.setItem(RECORDS_KEY, JSON.stringify(all));
  }
}

function toRecord(r: StoredRecord): SmokingRecord {
  return {
    id: r.id,
    occurredAt: new Date(r.occurredAt),
    recordedAt: new Date(r.recordedAt),
    timeZone: r.timeZone,
    quantity: r.quantity,
    type: r.type,
    trigger: r.trigger,
    memo: r.memo,
  };
}

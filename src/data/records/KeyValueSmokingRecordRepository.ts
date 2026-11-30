import { toUtcIso, type Clock } from '@/domain/shared/clock';
import type { IdGenerator } from '@/domain/shared/id';

import type { KeyValueStorage } from '../settings/KeyValueSettingsRepository';
import type {
  NewSmokingRecord,
  SmokingRecord,
  SmokingRecordRepository,
  SmokingType,
} from './SmokingRecordRepository';

const KEY = 'lifecycle.records.v1';

/** 저장되는 한 건. 시각은 모두 UTC ISO 문자열. 삭제한 기록도 남는다. */
type StoredRecord = {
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
      trigger: null,
      memo: null,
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
      trigger: null,
      memo: null,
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
      .map((r) => ({
        id: r.id,
        occurredAt: new Date(r.occurredAt),
        recordedAt: new Date(r.recordedAt),
        timeZone: r.timeZone,
        quantity: r.quantity,
        type: r.type,
        trigger: r.trigger,
        memo: r.memo,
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
    const raw = this.storage.getItem(KEY);
    if (raw == null) return [];
    try {
      const parsed: unknown = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as StoredRecord[]) : [];
    } catch {
      return [];
    }
  }

  private save(all: StoredRecord[]): void {
    this.storage.setItem(KEY, JSON.stringify(all));
  }
}

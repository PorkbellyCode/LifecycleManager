import { and, asc, eq, gte, isNull, lt } from 'drizzle-orm';

import { toUtcIso, type Clock } from '@/domain/shared/clock';
import type { IdGenerator } from '@/domain/shared/id';

import type { AppDatabase } from '../database';
import { habitLog, habitLogRevision, smokingLogDetail } from '../schema';
import { SMOKING_HABIT_ID } from './habitIds';
import {
  RecordNotFoundError,
  type NewSmokingRecord,
  type SmokingRecord,
  type SmokingRecordPatch,
  type SmokingRecordRepository,
  type SmokingRecordRevision,
  type SmokingType,
} from './SmokingRecordRepository';

export class SqliteSmokingRecordRepository implements SmokingRecordRepository {
  constructor(
    private readonly db: AppDatabase,
    private readonly clock: Clock,
    private readonly ids: IdGenerator,
  ) {}

  async add(input: NewSmokingRecord): Promise<SmokingRecord> {
    const now = this.clock.now();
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
    const nowIso = toUtcIso(now);
    // log와 detail은 함께 저장되거나 함께 안 남는다. 두 동기 드라이버(better-sqlite3, expo-sqlite) 모두 동기 콜백.
    this.db.transaction((tx) => {
      tx.insert(habitLog)
        .values({
          id: record.id,
          createdAt: nowIso,
          updatedAt: nowIso,
          habitId: SMOKING_HABIT_ID,
          occurredAt: toUtcIso(record.occurredAt),
          recordedAt: nowIso,
          tz: record.timeZone,
          quantity: record.quantity,
          trigger: record.trigger,
          memo: record.memo,
        })
        .run();
      tx.insert(smokingLogDetail).values({ logId: record.id, type: record.type }).run();
    });
    return record;
  }

  async listBetween(start: Date, end: Date): Promise<SmokingRecord[]> {
    // 저장 시각은 항상 toUtcIso의 24자 형식(YYYY-MM-DDTHH:mm:ss.sssZ)이라 문자열 순서가 시간 순서와 같다.
    const rows = await this.db
      .select()
      .from(habitLog)
      .innerJoin(smokingLogDetail, eq(smokingLogDetail.logId, habitLog.id))
      .where(
        and(
          eq(habitLog.habitId, SMOKING_HABIT_ID),
          isNull(habitLog.deletedAt),
          gte(habitLog.occurredAt, toUtcIso(start)),
          lt(habitLog.occurredAt, toUtcIso(end)),
        ),
      )
      .orderBy(asc(habitLog.occurredAt), asc(habitLog.id))
      .all();
    return rows.map(({ habit_log: log, smoking_log_detail: detail }) => toRecord(log, detail));
  }

  async findById(id: string): Promise<SmokingRecord | null> {
    const row = await this.db
      .select()
      .from(habitLog)
      .innerJoin(smokingLogDetail, eq(smokingLogDetail.logId, habitLog.id))
      .where(
        and(
          eq(habitLog.id, id),
          eq(habitLog.habitId, SMOKING_HABIT_ID),
          isNull(habitLog.deletedAt),
        ),
      )
      .get();
    return row ? toRecord(row.habit_log, row.smoking_log_detail) : null;
  }

  async update(id: string, patch: SmokingRecordPatch): Promise<SmokingRecord> {
    const nowIso = toUtcIso(this.clock.now());
    // 읽기 → 이력 → 수정이 한 트랜잭션 (동기 콜백). 실패하면 이력도 남지 않는다.
    return this.db.transaction((tx) => {
      const row = tx
        .select()
        .from(habitLog)
        .innerJoin(smokingLogDetail, eq(smokingLogDetail.logId, habitLog.id))
        .where(
          and(
            eq(habitLog.id, id),
            eq(habitLog.habitId, SMOKING_HABIT_ID),
            isNull(habitLog.deletedAt),
          ),
        )
        .get();
      if (!row) throw new RecordNotFoundError(id);
      const { habit_log: log, smoking_log_detail: detail } = row;
      const current = toRecord(log, detail);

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

      tx.insert(habitLogRevision)
        .values({
          id: this.ids.next(),
          createdAt: nowIso,
          updatedAt: nowIso,
          logId: id,
          snapshot: JSON.stringify({
            occurredAt: log.occurredAt,
            tz: log.tz,
            quantity: log.quantity,
            trigger: log.trigger,
            memo: log.memo,
            detail: { type: detail.type },
          }),
        })
        .run();
      tx.update(habitLog)
        .set({
          updatedAt: nowIso,
          occurredAt: toUtcIso(next.occurredAt),
          tz: next.timeZone,
          quantity: next.quantity,
          trigger: next.trigger,
          memo: next.memo,
        })
        .where(eq(habitLog.id, id))
        .run();
      tx.update(smokingLogDetail)
        .set({ type: next.type })
        .where(eq(smokingLogDetail.logId, id))
        .run();
      return { ...current, ...next };
    });
  }

  async listRevisions(id: string): Promise<SmokingRecordRevision[]> {
    const rows = await this.db
      .select()
      .from(habitLogRevision)
      .where(eq(habitLogRevision.logId, id))
      .orderBy(asc(habitLogRevision.createdAt), asc(habitLogRevision.id))
      .all();
    return rows.map((row) => {
      const s = JSON.parse(row.snapshot) as {
        occurredAt: string;
        tz: string;
        quantity: number;
        trigger: string | null;
        memo: string | null;
        detail: { type: SmokingType };
      };
      return {
        id: row.id,
        logId: row.logId,
        revisedAt: new Date(row.createdAt),
        before: {
          occurredAt: new Date(s.occurredAt),
          timeZone: s.tz,
          quantity: s.quantity,
          type: s.detail.type,
          trigger: s.trigger,
          memo: s.memo,
        },
      };
    });
  }

  async softDelete(id: string): Promise<void> {
    const now = toUtcIso(this.clock.now());
    await this.db
      .update(habitLog)
      .set({ deletedAt: now, updatedAt: now })
      .where(and(eq(habitLog.id, id), isNull(habitLog.deletedAt)))
      .run();
  }
}

function toRecord(
  log: typeof habitLog.$inferSelect,
  detail: typeof smokingLogDetail.$inferSelect,
): SmokingRecord {
  return {
    id: log.id,
    occurredAt: new Date(log.occurredAt),
    recordedAt: new Date(log.recordedAt),
    timeZone: log.tz,
    quantity: log.quantity,
    type: detail.type as SmokingType,
    trigger: log.trigger,
    memo: log.memo,
  };
}

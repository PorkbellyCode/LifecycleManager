import { and, asc, eq, gte, isNull, lt } from 'drizzle-orm';

import { toUtcIso, type Clock } from '@/domain/shared/clock';
import type { IdGenerator } from '@/domain/shared/id';

import type { AppDatabase } from '../database';
import { habitLog, smokingLogDetail } from '../schema';
import { SMOKING_HABIT_ID } from './habitIds';
import type {
  NewSmokingRecord,
  SmokingRecord,
  SmokingRecordRepository,
  SmokingType,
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
      trigger: null,
      memo: null,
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
    return rows.map(({ habit_log: log, smoking_log_detail: detail }) => ({
      id: log.id,
      occurredAt: new Date(log.occurredAt),
      recordedAt: new Date(log.recordedAt),
      timeZone: log.tz,
      quantity: log.quantity,
      type: detail.type as SmokingType,
      trigger: log.trigger,
      memo: log.memo,
    }));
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

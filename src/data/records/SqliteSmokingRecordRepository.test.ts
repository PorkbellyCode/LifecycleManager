import { eq, sql } from 'drizzle-orm';

import { FixedClock } from '@/domain/shared/clock';
import { SequentialIdGenerator } from '@/domain/shared/id';

import { SMOKING_HABIT_ID, habit, habitLog, smokingLogDetail } from '../schema';
import { createTestDatabase } from '../testing/createTestDatabase';
import { SqliteSmokingRecordRepository } from './SqliteSmokingRecordRepository';

const NOW = '2026-11-30T05:00:00.000Z';

describe('SqliteSmokingRecordRepository', () => {
  let testDb: ReturnType<typeof createTestDatabase>;
  let clock: FixedClock;
  let repo: SqliteSmokingRecordRepository;

  beforeEach(() => {
    testDb = createTestDatabase();
    clock = new FixedClock(new Date(NOW));
    repo = new SqliteSmokingRecordRepository(testDb.db, clock, new SequentialIdGenerator('log'));
  });

  afterEach(() => testDb.close());

  it('마이그레이션이 smoking 습관 행을 하나 심는다', async () => {
    const rows = await testDb.db.select().from(habit).all();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      id: SMOKING_HABIT_ID,
      key: 'smoking',
      unit: 'count',
      direction: 'decrease',
    });
  });

  it('add는 기본값(지금, 1, cigarette)으로 log와 detail을 한 행씩 저장한다', async () => {
    const record = await repo.add({ timeZone: 'Asia/Seoul' });

    expect(record).toEqual({
      id: 'log-1',
      occurredAt: new Date(NOW),
      recordedAt: new Date(NOW),
      timeZone: 'Asia/Seoul',
      quantity: 1,
      type: 'cigarette',
      trigger: null,
      memo: null,
    });
    const logs = await testDb.db.select().from(habitLog).all();
    expect(logs).toHaveLength(1);
    expect(logs[0]).toMatchObject({
      habitId: SMOKING_HABIT_ID,
      tz: 'Asia/Seoul',
      createdAt: NOW,
      updatedAt: NOW,
      deletedAt: null,
    });
    expect(await testDb.db.select().from(smokingLogDetail).all()).toEqual([
      { logId: 'log-1', type: 'cigarette' },
    ]);
  });

  it('지난 시각을 주면 occurredAt은 그 시각, recordedAt은 지금', async () => {
    const past = new Date('2026-11-30T01:00:00.000Z');
    const record = await repo.add({
      occurredAt: past,
      quantity: 2,
      type: 'heated',
      timeZone: 'Asia/Seoul',
    });
    expect(record.occurredAt).toEqual(past);
    expect(record.recordedAt).toEqual(new Date(NOW));
    expect(record.quantity).toBe(2);
    expect(record.type).toBe('heated');
  });

  it('listBetween은 [start, end)만, 오름차순으로, 삭제한 기록 없이 돌려준다', async () => {
    const at = (iso: string) => repo.add({ occurredAt: new Date(iso), timeZone: 'Asia/Seoul' });
    await at('2026-11-30T03:00:00.000Z'); // log-1: 경계 start 포함
    await at('2026-11-30T02:59:59.999Z'); // log-2: start 직전, 제외
    await at('2026-11-30T09:00:00.000Z'); // log-3: end 정각, 제외
    await at('2026-11-30T08:59:59.999Z'); // log-4: 포함
    await at('2026-11-30T05:00:00.000Z'); // log-5: 포함
    const deleted = await at('2026-11-30T06:00:00.000Z'); // log-6: 삭제
    await repo.softDelete(deleted.id);

    const list = await repo.listBetween(
      new Date('2026-11-30T03:00:00.000Z'),
      new Date('2026-11-30T09:00:00.000Z'),
    );
    expect(list.map((r) => r.id)).toEqual(['log-1', 'log-5', 'log-4']);
  });

  it('softDelete는 행을 남기고 deleted_at·updated_at만 지금으로 채운다', async () => {
    const record = await repo.add({ timeZone: 'Asia/Seoul' });
    clock.advance(60_000);
    await repo.softDelete(record.id);

    const row = await testDb.db.select().from(habitLog).where(eq(habitLog.id, record.id)).get();
    expect(row).toMatchObject({
      deletedAt: '2026-11-30T05:01:00.000Z',
      updatedAt: '2026-11-30T05:01:00.000Z',
      createdAt: NOW,
    });
    expect(await testDb.db.select().from(smokingLogDetail).all()).toHaveLength(1);
  });

  it('이미 지운 기록을 다시 지워도 처음 deleted_at을 지킨다', async () => {
    const record = await repo.add({ timeZone: 'Asia/Seoul' });
    clock.advance(60_000);
    await repo.softDelete(record.id);
    clock.advance(60_000);
    await repo.softDelete(record.id);

    const row = await testDb.db.select().from(habitLog).where(eq(habitLog.id, record.id)).get();
    expect(row?.deletedAt).toBe('2026-11-30T05:01:00.000Z');
  });

  it('detail 저장이 실패하면 log도 남지 않는다 (트랜잭션)', async () => {
    // detail 저장만 실패하도록 트리거를 건다
    testDb.db.run(
      sql`CREATE TRIGGER fail_detail BEFORE INSERT ON smoking_log_detail BEGIN SELECT RAISE(ABORT, 'detail 실패'); END`,
    );
    await expect(repo.add({ timeZone: 'Asia/Seoul' })).rejects.toThrow('detail 실패');
    expect(await testDb.db.select().from(habitLog).all()).toHaveLength(0);
    expect(await testDb.db.select().from(smokingLogDetail).all()).toHaveLength(0);
  });
});

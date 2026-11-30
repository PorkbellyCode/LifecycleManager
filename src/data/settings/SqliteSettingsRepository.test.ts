import { FixedClock } from '@/domain/shared/clock';
import { SequentialIdGenerator } from '@/domain/shared/id';

import { appSettings } from '../schema';
import { createTestDatabase } from '../testing/createTestDatabase';
import { SqliteSettingsRepository } from './SqliteSettingsRepository';

describe('SqliteSettingsRepository', () => {
  let testDb: ReturnType<typeof createTestDatabase>;
  let clock: FixedClock;
  let repo: SqliteSettingsRepository;

  beforeEach(() => {
    testDb = createTestDatabase();
    clock = new FixedClock(new Date('2026-11-30T00:00:00Z'));
    repo = new SqliteSettingsRepository(testDb.db, clock, new SequentialIdGenerator('setting'));
  });

  afterEach(() => testDb.close());

  it('저장한 적 없는 키는 undefined', async () => {
    expect(await repo.get('devMemo')).toBeUndefined();
  });

  it('저장한 값을 다시 읽는다', async () => {
    await repo.set('devMemo', '안녕 🏋️');
    expect(await repo.get('devMemo')).toEqual({
      value: '안녕 🏋️',
      updatedAt: '2026-11-30T00:00:00.000Z',
    });
  });

  it('같은 키를 다시 저장하면 행을 늘리지 않고 값과 updated_at만 바꾼다', async () => {
    await repo.set('devMemo', '처음');
    clock.advance(60_000);
    await repo.set('devMemo', '두 번째');

    const rows = await testDb.db.select().from(appSettings).all();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      id: 'setting-1',
      key: 'devMemo',
      value: JSON.stringify('두 번째'),
      createdAt: '2026-11-30T00:00:00.000Z',
      updatedAt: '2026-11-30T00:01:00.000Z',
    });
  });

  it('새 Repository로 다시 열어도 값이 남아 있다 (같은 DB)', async () => {
    await repo.set('devMemo', '남아 있나?');
    const reopened = new SqliteSettingsRepository(testDb.db, clock, new SequentialIdGenerator('x'));
    expect((await reopened.get('devMemo'))?.value).toBe('남아 있나?');
  });

  it('저장된 값이 JSON이 아니면 undefined (앱이 죽지 않는다)', async () => {
    await testDb.db
      .insert(appSettings)
      .values({
        id: 'broken-1',
        key: 'devMemo',
        value: '{not json',
        createdAt: '2026-11-30T00:00:00.000Z',
        updatedAt: '2026-11-30T00:00:00.000Z',
      })
      .run();

    expect(await repo.get('devMemo')).toBeUndefined();
  });
});

import { FixedClock } from '@/domain/shared/clock';
import { SequentialIdGenerator } from '@/domain/shared/id';

import { SqliteSmokingRecordRepository } from '../records/SqliteSmokingRecordRepository';
import { SqliteSettingsRepository } from '../settings/SqliteSettingsRepository';
import { createTestDatabase } from '../testing/createTestDatabase';
import type { BackupFile } from './backupFormat';
import { SqliteBackupRepository } from './SqliteBackupRepository';

const START = new Date('2026-11-30T05:00:00.000Z');

describe('SqliteBackupRepository', () => {
  let testDb: ReturnType<typeof createTestDatabase>;
  let clock: FixedClock;
  let settings: SqliteSettingsRepository;
  let records: SqliteSmokingRecordRepository;
  let backup: SqliteBackupRepository;
  const range: [Date, Date] = [new Date('2026-01-01T00:00:00Z'), new Date('2027-01-01T00:00:00Z')];

  beforeEach(() => {
    testDb = createTestDatabase();
    clock = new FixedClock(START);
    const ids = new SequentialIdGenerator('id');
    settings = new SqliteSettingsRepository(testDb.db, clock, ids);
    records = new SqliteSmokingRecordRepository(testDb.db, clock, ids);
    backup = new SqliteBackupRepository(testDb.db, clock);
  });

  afterEach(() => testDb.close());

  it('내보내고 지우고 가져오면 모든 것이 그대로 돌아온다', async () => {
    await settings.set('devMemo', '메모');
    await settings.set('daySchedule', { wake: '06:00', sleep: '01:00' });
    const a = await records.add({ timeZone: 'Asia/Seoul', memo: 'a' });
    clock.advance(60_000);
    const b = await records.add({ timeZone: 'Asia/Seoul', quantity: 2, type: 'heated' });
    clock.advance(60_000);
    await records.add({ timeZone: 'Asia/Seoul' });
    clock.advance(60_000);
    await records.update(a.id, { quantity: 3, memo: null });
    await records.softDelete(b.id);

    const before = await backup.exportAll();
    expect(before.tables.habitLog).toHaveLength(3);
    expect(before.tables.habitLogRevision).toHaveLength(1);
    const revisions = await records.listRevisions(a.id);

    await backup.deleteAll();
    expect(await records.listBetween(...range)).toEqual([]);
    expect(await settings.get('daySchedule')).toBeUndefined();

    await backup.restoreAll(before);
    const after = await backup.exportAll();
    expect(after.tables).toEqual(before.tables);
    expect(await records.listRevisions(a.id)).toEqual(revisions);
    expect(await records.findById(b.id)).toBeNull();
    expect((await settings.get('devMemo'))?.value).toBe('메모');
  });

  it('복원은 지금 데이터를 파일 내용으로 바꾼다', async () => {
    const other = createTestDatabase();
    const otherRecords = new SqliteSmokingRecordRepository(
      other.db,
      clock,
      new SequentialIdGenerator('other'),
    );
    const b = await otherRecords.add({ timeZone: 'Asia/Seoul' });
    const file = await new SqliteBackupRepository(other.db, clock).exportAll();
    other.close();

    const a = await records.add({ timeZone: 'Asia/Seoul' });
    await backup.restoreAll(file);
    expect(await records.findById(a.id)).toBeNull();
    expect(await records.findById(b.id)).not.toBeNull();
  });

  it('복원이 실패하면 지금 데이터가 그대로다', async () => {
    await settings.set('devMemo', '그대로');
    const a = await records.add({ timeZone: 'Asia/Seoul' });
    const good = await backup.exportAll();
    const broken: BackupFile = {
      ...good,
      tables: {
        ...good.tables,
        smokingLogDetail: [{ logId: 'nope', type: 'cigarette' }],
      },
    };

    await expect(backup.restoreAll(broken)).rejects.toBeDefined();
    expect(await records.findById(a.id)).not.toBeNull();
    expect((await settings.get('devMemo'))?.value).toBe('그대로');
    expect((await backup.exportAll()).tables).toEqual(good.tables);
  });

  it('전체 삭제는 습관 행을 남겨 둬서 다시 기록할 수 있다', async () => {
    await records.add({ timeZone: 'Asia/Seoul' });
    await backup.deleteAll();
    await expect(records.add({ timeZone: 'Asia/Seoul' })).resolves.toBeDefined();
    expect((await backup.exportAll()).tables.habit).toHaveLength(1);
  });

  it('기록 500개도 복원한다', async () => {
    for (let i = 0; i < 500; i++) await records.add({ timeZone: 'Asia/Seoul' });
    const file = await backup.exportAll();
    await backup.deleteAll();
    await backup.restoreAll(file);
    expect(await records.listBetween(...range)).toHaveLength(500);
  });
});

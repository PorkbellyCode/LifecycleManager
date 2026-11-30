import { FixedClock } from '@/domain/shared/clock';
import { SequentialIdGenerator } from '@/domain/shared/id';

import { KeyValueSmokingRecordRepository } from '../records/KeyValueSmokingRecordRepository';
import { SqliteSmokingRecordRepository } from '../records/SqliteSmokingRecordRepository';
import {
  KeyValueSettingsRepository,
  createMemoryStorage,
} from '../settings/KeyValueSettingsRepository';
import { SqliteSettingsRepository } from '../settings/SqliteSettingsRepository';
import { createTestDatabase } from '../testing/createTestDatabase';
import { parseBackup, serializeBackup } from './backupFormat';
import { KeyValueBackupRepository } from './KeyValueBackupRepository';
import { SqliteBackupRepository } from './SqliteBackupRepository';

const START = new Date('2026-11-30T05:00:00.000Z');
const range: [Date, Date] = [new Date('2026-01-01T00:00:00Z'), new Date('2027-01-01T00:00:00Z')];

function makeKeyValue(clock: FixedClock, prefix = 'kv') {
  const storage = createMemoryStorage();
  const ids = new SequentialIdGenerator(prefix);
  return {
    storage,
    settings: new KeyValueSettingsRepository(storage, clock),
    records: new KeyValueSmokingRecordRepository(storage, clock, ids),
    backup: new KeyValueBackupRepository(storage, clock, ids),
  };
}

/** 기록 3개(수정 1, 삭제 1)와 설정 2개를 넣는다 */
async function fill(
  settings: { set: KeyValueSettingsRepository['set'] },
  records: KeyValueSmokingRecordRepository | SqliteSmokingRecordRepository,
  clock: FixedClock,
) {
  await settings.set('devMemo', '메모');
  await settings.set('daySchedule', { wake: '06:00', sleep: '01:00' });
  const a = await records.add({ timeZone: 'Asia/Seoul', memo: 'a' });
  clock.advance(60_000);
  const b = await records.add({ timeZone: 'Asia/Seoul', quantity: 2, type: 'heated' });
  clock.advance(60_000);
  await records.add({ timeZone: 'Asia/Seoul', trigger: '커피' });
  clock.advance(60_000);
  await records.update(a.id, { quantity: 3, memo: null });
  await records.softDelete(b.id);
  return { a, b };
}

describe('KeyValueBackupRepository', () => {
  it('내보내고 지우고 가져오면 모든 것이 그대로 돌아온다', async () => {
    const clock = new FixedClock(START);
    const kv = makeKeyValue(clock);
    const { a, b } = await fill(kv.settings, kv.records, clock);
    const before = await kv.backup.exportAll();
    const revisions = await kv.records.listRevisions(a.id);
    expect(before.tables.habitLog).toHaveLength(3);

    await kv.backup.deleteAll();
    expect(await kv.records.listBetween(...range)).toEqual([]);
    expect(await kv.settings.get('daySchedule')).toBeUndefined();
    expect(await kv.records.listRevisions(a.id)).toEqual([]);

    await kv.backup.restoreAll(before);
    const after = await kv.backup.exportAll();
    expect(after.tables.habitLog).toEqual(before.tables.habitLog);
    expect(after.tables.smokingLogDetail).toEqual(before.tables.smokingLogDetail);
    expect(after.tables.habitLogRevision).toEqual(before.tables.habitLogRevision);
    expect(await kv.records.listRevisions(a.id)).toEqual(revisions);
    expect(await kv.records.findById(b.id)).toBeNull();
    expect((await kv.settings.get('devMemo'))?.value).toBe('메모');
  });

  it('복원은 지금 데이터를 파일 내용으로 바꾼다', async () => {
    const clock = new FixedClock(START);
    const source = makeKeyValue(clock, 'src');
    const b = await source.records.add({ timeZone: 'Asia/Seoul' });
    const file = await source.backup.exportAll();

    const kv = makeKeyValue(clock, 'now');
    const a = await kv.records.add({ timeZone: 'Asia/Seoul' });
    await kv.settings.set('devMemo', '지워질 값');
    await kv.backup.restoreAll(file);
    expect(await kv.records.findById(a.id)).toBeNull();
    expect(await kv.records.findById(b.id)).not.toBeNull();
    expect(await kv.settings.get('devMemo')).toBeUndefined();
  });

  it('SQLite에서 내보낸 파일을 받아도 같게 보인다', async () => {
    const clock = new FixedClock(START);
    const testDb = createTestDatabase();
    const ids = new SequentialIdGenerator('sq');
    const sqSettings = new SqliteSettingsRepository(testDb.db, clock, ids);
    const sqRecords = new SqliteSmokingRecordRepository(testDb.db, clock, ids);
    const { a, b } = await fill(sqSettings, sqRecords, clock);
    const file = await new SqliteBackupRepository(testDb.db, clock).exportAll();

    const kv = makeKeyValue(clock);
    await kv.backup.restoreAll(file);
    expect(await kv.records.listBetween(...range)).toEqual(await sqRecords.listBetween(...range));
    expect(await kv.records.findById(a.id)).toEqual(await sqRecords.findById(a.id));
    expect(await kv.records.findById(b.id)).toBeNull();
    expect(await kv.records.listRevisions(a.id)).toEqual(await sqRecords.listRevisions(a.id));
    expect(await kv.settings.get('daySchedule')).toEqual({
      value: { wake: '06:00', sleep: '01:00' },
      updatedAt: (await sqSettings.get('daySchedule'))!.updatedAt,
    });
    testDb.close();
  });

  it('웹에서 내보낸 파일을 SQLite가 받아도 같게 보인다', async () => {
    const clock = new FixedClock(START);
    const kv = makeKeyValue(clock);
    const { a } = await fill(kv.settings, kv.records, clock);
    const file = await kv.backup.exportAll();

    const testDb = createTestDatabase();
    const ids = new SequentialIdGenerator('sq');
    const sqRecords = new SqliteSmokingRecordRepository(testDb.db, clock, ids);
    const sqSettings = new SqliteSettingsRepository(testDb.db, clock, ids);
    await new SqliteBackupRepository(testDb.db, clock).restoreAll(file);
    expect(await sqRecords.listBetween(...range)).toEqual(await kv.records.listBetween(...range));
    expect(await sqRecords.listRevisions(a.id)).toEqual(await kv.records.listRevisions(a.id));
    expect((await sqSettings.get('devMemo'))?.value).toBe('메모');
    testDb.close();
  });

  it('복원 도중 저장이 실패하면 이전 데이터가 그대로다', async () => {
    const clock = new FixedClock(START);
    const source = makeKeyValue(clock, 'src');
    await fill(source.settings, source.records, clock);
    const file = await source.backup.exportAll();

    for (const failAt of [1, 2, 3, 4]) {
      const inner = createMemoryStorage();
      let calls = 0;
      let armed = false;
      const storage = {
        ...inner,
        setItem: (k: string, v: string) => {
          if (armed && ++calls === failAt) throw new Error('quota');
          inner.setItem(k, v);
        },
      };
      const ids = new SequentialIdGenerator('now');
      const settings = new KeyValueSettingsRepository(storage, clock);
      const records = new KeyValueSmokingRecordRepository(storage, clock, ids);
      const backup = new KeyValueBackupRepository(storage, clock, ids);
      await settings.set('devMemo', '그대로');
      await settings.set('onboardingCompletedAt', '2026-11-01T00:00:00.000Z');
      const a = await records.add({ timeZone: 'Asia/Seoul' });
      await records.update(a.id, { quantity: 5 });
      const snapshot = JSON.stringify(
        [
          'lifecycle.records.v1',
          'lifecycle.recordRevisions.v1',
          ...[
            'devMemo',
            'daySchedule',
            'habitProfile',
            'onboardingCompletedAt',
            'lastExportedAt',
          ].map((k) => 'lifecycle.settings.' + k),
        ].map((k) => inner.getItem(k)),
      );

      armed = true;
      await expect(backup.restoreAll(file)).rejects.toThrow('quota');
      armed = false;
      expect(
        JSON.stringify(
          [
            'lifecycle.records.v1',
            'lifecycle.recordRevisions.v1',
            ...[
              'devMemo',
              'daySchedule',
              'habitProfile',
              'onboardingCompletedAt',
              'lastExportedAt',
            ].map((k) => 'lifecycle.settings.' + k),
          ].map((k) => inner.getItem(k)),
        ),
      ).toBe(snapshot);
    }
  });

  it('updatedAt 없는 설정도 스스로의 검증을 통과하는 파일로 내보낸다', async () => {
    const clock = new FixedClock(START);
    const kv = makeKeyValue(clock);
    kv.storage.setItem('lifecycle.settings.devMemo', JSON.stringify({ value: 'x' }));
    const file = await kv.backup.exportAll();
    expect(parseBackup(serializeBackup(file)).ok).toBe(true);
  });
});

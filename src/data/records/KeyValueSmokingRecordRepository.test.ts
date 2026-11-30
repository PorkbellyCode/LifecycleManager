import { FixedClock } from '@/domain/shared/clock';
import { SequentialIdGenerator } from '@/domain/shared/id';

import { createMemoryStorage } from '../settings/KeyValueSettingsRepository';
import { RecordNotFoundError } from './SmokingRecordRepository';
import { KeyValueSmokingRecordRepository } from './KeyValueSmokingRecordRepository';

const NOW = '2026-11-30T05:00:00.000Z';
const KEY = 'lifecycle.records.v1';
const REVISIONS_KEY = 'lifecycle.recordRevisions.v1';

describe('KeyValueSmokingRecordRepository', () => {
  let storage: ReturnType<typeof createMemoryStorage>;
  let clock: FixedClock;
  let repo: KeyValueSmokingRecordRepository;

  beforeEach(() => {
    storage = createMemoryStorage();
    clock = new FixedClock(new Date(NOW));
    repo = new KeyValueSmokingRecordRepository(storage, clock, new SequentialIdGenerator('log'));
  });

  it('add는 기본값(지금, 1, cigarette)으로 저장한다', async () => {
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
    expect(JSON.parse(storage.getItem(KEY)!)).toHaveLength(1);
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
    await at('2026-11-30T03:00:00.000Z'); // log-1
    await at('2026-11-30T02:59:59.999Z'); // log-2 제외
    await at('2026-11-30T09:00:00.000Z'); // log-3 제외
    await at('2026-11-30T08:59:59.999Z'); // log-4
    await at('2026-11-30T05:00:00.000Z'); // log-5
    const deleted = await at('2026-11-30T06:00:00.000Z'); // log-6 삭제
    await repo.softDelete(deleted.id);

    const list = await repo.listBetween(
      new Date('2026-11-30T03:00:00.000Z'),
      new Date('2026-11-30T09:00:00.000Z'),
    );
    expect(list.map((r) => r.id)).toEqual(['log-1', 'log-5', 'log-4']);
  });

  it('softDelete는 기록을 지우지 않고 deletedAt만 채운다', async () => {
    const record = await repo.add({ timeZone: 'Asia/Seoul' });
    clock.advance(60_000);
    await repo.softDelete(record.id);

    const stored = JSON.parse(storage.getItem(KEY)!);
    expect(stored).toHaveLength(1);
    expect(stored[0].deletedAt).toBe('2026-11-30T05:01:00.000Z');
    expect(stored[0].updatedAt).toBe('2026-11-30T05:01:00.000Z');
    expect(stored[0].createdAt).toBe(NOW);
  });

  it('이미 지운 기록을 다시 지워도 처음 deleted_at을 지킨다', async () => {
    const record = await repo.add({ timeZone: 'Asia/Seoul' });
    clock.advance(60_000);
    await repo.softDelete(record.id);
    clock.advance(60_000);
    await repo.softDelete(record.id);

    expect(JSON.parse(storage.getItem(KEY)!)[0].deletedAt).toBe('2026-11-30T05:01:00.000Z');
  });

  it('깨진 JSON이면 빈 목록으로 시작하고 새 기록을 받는다', async () => {
    storage.setItem(KEY, '{깨짐');
    const all = new Date('2000-01-01T00:00:00.000Z');
    const end = new Date('2100-01-01T00:00:00.000Z');
    expect(await repo.listBetween(all, end)).toEqual([]);
    await repo.add({ timeZone: 'Asia/Seoul' });
    expect(await repo.listBetween(all, end)).toHaveLength(1);
  });

  it('배열이 아닌 JSON도 빈 목록으로 본다', async () => {
    storage.setItem(KEY, '{"a":1}');
    expect(await repo.listBetween(new Date(0), new Date('2100-01-01T00:00:00.000Z'))).toEqual([]);
  });

  it('add stores trigger and memo', async () => {
    const record = await repo.add({ timeZone: 'Asia/Seoul', trigger: 'coffee', memo: '아침' });
    expect(record).toMatchObject({ trigger: 'coffee', memo: '아침' });
    expect(await repo.findById(record.id)).toMatchObject({ trigger: 'coffee', memo: '아침' });
  });

  it('findById returns record, null for unknown and soft-deleted', async () => {
    const record = await repo.add({ timeZone: 'Asia/Seoul', quantity: 3 });
    expect(await repo.findById(record.id)).toEqual(record);
    expect(await repo.findById('nope')).toBeNull();
    await repo.softDelete(record.id);
    expect(await repo.findById(record.id)).toBeNull();
  });

  it('update changes fields and keeps previous values as revision', async () => {
    const record = await repo.add({ timeZone: 'Asia/Seoul', quantity: 1, memo: '처음' });
    clock.advance(60_000);
    const newTime = new Date('2026-11-30T01:00:00.000Z');
    const updated = await repo.update(record.id, {
      occurredAt: newTime,
      quantity: 4,
      type: 'heated',
      trigger: 'stress',
      memo: null,
      timeZone: 'Asia/Tokyo',
    });
    const expected = {
      id: record.id,
      occurredAt: newTime,
      recordedAt: new Date(NOW),
      timeZone: 'Asia/Tokyo',
      quantity: 4,
      type: 'heated',
      trigger: 'stress',
      memo: null,
    };
    expect(updated).toEqual(expected);
    expect(await repo.findById(record.id)).toEqual(expected);
    expect(
      await repo.listBetween(
        new Date('2026-11-30T00:00:00.000Z'),
        new Date('2026-11-30T02:00:00.000Z'),
      ),
    ).toEqual([expected]);
    expect(JSON.parse(storage.getItem(KEY)!)[0].updatedAt).toBe('2026-11-30T05:01:00.000Z');

    const revisions = await repo.listRevisions(record.id);
    expect(revisions).toHaveLength(1);
    expect(revisions[0]).toMatchObject({
      logId: record.id,
      revisedAt: new Date('2026-11-30T05:01:00.000Z'),
      before: {
        occurredAt: new Date(NOW),
        timeZone: 'Asia/Seoul',
        quantity: 1,
        type: 'cigarette',
        trigger: null,
        memo: '처음',
      },
    });
    const stored = JSON.parse(storage.getItem(REVISIONS_KEY)!);
    expect(stored).toHaveLength(1);
    expect(stored[0]).toMatchObject({ logId: record.id, createdAt: '2026-11-30T05:01:00.000Z' });
  });

  it('update twice keeps two revisions in order', async () => {
    const record = await repo.add({ timeZone: 'Asia/Seoul', quantity: 1 });
    clock.advance(60_000);
    await repo.update(record.id, { quantity: 2 });
    clock.advance(60_000);
    await repo.update(record.id, { quantity: 3 });

    const revisions = await repo.listRevisions(record.id);
    expect(revisions.map((r) => r.before.quantity)).toEqual([1, 2]);
    expect(revisions.map((r) => r.revisedAt.toISOString())).toEqual([
      '2026-11-30T05:01:00.000Z',
      '2026-11-30T05:02:00.000Z',
    ]);
    expect((await repo.findById(record.id))?.quantity).toBe(3);
  });

  it('update moves record between days', async () => {
    const record = await repo.add({ timeZone: 'Asia/Seoul' });
    const oldRange: [Date, Date] = [
      new Date('2026-11-30T00:00:00.000Z'),
      new Date('2026-12-01T00:00:00.000Z'),
    ];
    const newRange: [Date, Date] = [
      new Date('2026-11-29T00:00:00.000Z'),
      new Date('2026-11-30T00:00:00.000Z'),
    ];
    await repo.update(record.id, { occurredAt: new Date('2026-11-29T12:00:00.000Z') });
    expect(await repo.listBetween(...oldRange)).toEqual([]);
    expect((await repo.listBetween(...newRange)).map((r) => r.id)).toEqual([record.id]);
  });

  it('update rejects deleted or unknown record', async () => {
    const record = await repo.add({ timeZone: 'Asia/Seoul' });
    await repo.softDelete(record.id);
    await expect(repo.update(record.id, { quantity: 2 })).rejects.toBeInstanceOf(
      RecordNotFoundError,
    );
    await expect(repo.update('nope', { quantity: 2 })).rejects.toBeInstanceOf(RecordNotFoundError);
    expect(await repo.listRevisions(record.id)).toHaveLength(0);
    expect(storage.getItem(REVISIONS_KEY)).toBeNull();
  });

  it('update with empty patch returns record without revision', async () => {
    const record = await repo.add({ timeZone: 'Asia/Seoul', quantity: 2 });
    clock.advance(60_000);
    expect(await repo.update(record.id, {})).toEqual(record);
    expect(
      await repo.update(record.id, { quantity: 2, type: 'cigarette', occurredAt: new Date(NOW) }),
    ).toEqual(record);
    expect(await repo.listRevisions(record.id)).toHaveLength(0);
    expect(JSON.parse(storage.getItem(KEY)!)[0].updatedAt).toBe(NOW);
  });
});

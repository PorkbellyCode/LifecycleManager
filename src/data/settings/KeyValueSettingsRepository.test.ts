import { FixedClock } from '@/domain/shared/clock';

import { KeyValueSettingsRepository, createMemoryStorage } from './KeyValueSettingsRepository';

describe('KeyValueSettingsRepository', () => {
  it('저장한 값과 시각을 다시 읽는다', async () => {
    const storage = createMemoryStorage();
    const clock = new FixedClock(new Date('2026-11-30T00:00:00Z'));
    await new KeyValueSettingsRepository(storage, clock).set('devMemo', '웹');

    const reopened = new KeyValueSettingsRepository(storage, clock);
    expect(await reopened.get('devMemo')).toEqual({
      value: '웹',
      updatedAt: '2026-11-30T00:00:00.000Z',
    });
  });

  it('깨진 값은 없는 것으로 본다', async () => {
    const storage = createMemoryStorage();
    storage.setItem('lifecycle.settings.devMemo', '{not json');
    const repo = new KeyValueSettingsRepository(storage, new FixedClock(new Date()));
    expect(await repo.get('devMemo')).toBeUndefined();
  });
});

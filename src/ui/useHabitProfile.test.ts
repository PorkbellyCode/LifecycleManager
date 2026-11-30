import { FixedClock } from '@/domain/shared/clock';

import type { SettingsRepository } from '@/data/settings/SettingsRepository';
import {
  KeyValueSettingsRepository,
  createMemoryStorage,
} from '@/data/settings/KeyValueSettingsRepository';

import { readHabitProfile } from './useHabitProfile';

function setup() {
  const storage = createMemoryStorage();
  const repo = new KeyValueSettingsRepository(storage, new FixedClock(new Date()));
  return { storage, repo };
}

describe('readHabitProfile', () => {
  it('저장 안 됐으면 null', async () => {
    expect(await readHabitProfile(setup().repo)).toBeNull();
  });

  it('저장한 값을 그대로 돌려준다', async () => {
    const { repo } = setup();
    await repo.set('habitProfile', { usualDailyQuantity: 15, type: 'heated' });
    expect(await readHabitProfile(repo)).toEqual({ usualDailyQuantity: 15, type: 'heated' });
  });

  it('형식이 틀리면 null', async () => {
    const { storage, repo } = setup();
    const put = (value: unknown) =>
      storage.setItem(
        'lifecycle.settings.habitProfile',
        JSON.stringify({ value, updatedAt: '2026-11-30T00:00:00.000Z' }),
      );
    put({ usualDailyQuantity: 'x', type: 'cigarette' });
    expect(await readHabitProfile(repo)).toBeNull();
    for (const q of [0, 61, 1.5]) {
      put({ usualDailyQuantity: q, type: 'cigarette' });
      expect(await readHabitProfile(repo)).toBeNull();
    }
    put({ usualDailyQuantity: 10, type: 'pipe' });
    expect(await readHabitProfile(repo)).toBeNull();
  });

  it('읽기가 실패해도 throw하지 않고 null', async () => {
    const failing = {
      get: () => Promise.reject(new Error('boom')),
      set: () => Promise.resolve(),
    } as unknown as SettingsRepository;
    expect(await readHabitProfile(failing)).toBeNull();
  });
});

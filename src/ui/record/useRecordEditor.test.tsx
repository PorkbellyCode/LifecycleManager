import { act, renderHook, waitFor } from '@testing-library/react-native';

import type {
  SmokingRecord,
  SmokingRecordRepository,
} from '@/data/records/SmokingRecordRepository';
import type { SettingsRepository } from '@/data/settings/SettingsRepository';
import { FixedClock } from '@/domain/shared/clock';

import { useRecordEditor } from './useRecordEditor';

const saved: SmokingRecord = {
  id: 'n1',
  occurredAt: new Date('2026-11-30T05:00:00Z'),
  recordedAt: new Date('2026-11-30T05:00:00Z'),
  timeZone: 'Asia/Seoul',
  quantity: 1,
  type: 'cigarette',
  trigger: null,
  memo: null,
};

describe('useRecordEditor', () => {
  it('ignores a second save() call while the first is still running', async () => {
    let release: () => void = () => {};
    const add = jest.fn(
      () => new Promise<SmokingRecord>((resolve) => (release = () => resolve(saved))),
    );
    const records = { add } as unknown as SmokingRecordRepository;
    const onDone = jest.fn();
    const { result } = await renderHook(() =>
      useRecordEditor(
        records,
        { kind: 'new' },
        new FixedClock(new Date('2026-11-30T05:00:00Z')),
        'Asia/Seoul',
        onDone,
      ),
    );
    await act(async () => {
      // 같은 렌더의 save를 연달아 부른다 (연타)
      const first = result.current.save();
      const second = result.current.save();
      release();
      await Promise.all([first, second]);
    });
    expect(add).toHaveBeenCalledTimes(1);
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('new records default to the habit profile type', async () => {
    const settings = {
      get: jest.fn(async () => ({
        value: { usualDailyQuantity: 10, type: 'heated' },
        updatedAt: new Date(),
      })),
    } as unknown as SettingsRepository;
    const { result } = await renderHook(() =>
      useRecordEditor(
        {} as SmokingRecordRepository,
        { kind: 'new' },
        new FixedClock(new Date('2026-11-30T05:00:00Z')),
        'Asia/Seoul',
        jest.fn(),
        settings,
      ),
    );
    await waitFor(() => expect(result.current.type).toBe('heated'));
  });
});

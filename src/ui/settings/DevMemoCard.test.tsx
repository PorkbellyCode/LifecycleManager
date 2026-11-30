import { fireEvent, render, screen } from '@testing-library/react-native';

import { RepositoriesContext } from '@/data/RepositoriesContext';
import type { BackupRepository } from '@/data/backup/BackupRepository';
import {
  KeyValueSettingsRepository,
  createMemoryStorage,
} from '@/data/settings/KeyValueSettingsRepository';
import type { SmokingRecordRepository } from '@/data/records/SmokingRecordRepository';
import type { SettingsRepository } from '@/data/settings/SettingsRepository';
import { FixedClock } from '@/domain/shared/clock';

import { DevMemoCard } from './DevMemoCard';

// 이 카드는 기록 저장소를 쓰지 않는다
const records = {} as SmokingRecordRepository;
const backup = {} as BackupRepository;

function renderCard(settings: SettingsRepository) {
  return render(
    <RepositoriesContext.Provider value={{ settings, records, backup }}>
      <DevMemoCard />
    </RepositoriesContext.Provider>,
  );
}

describe('DevMemoCard', () => {
  it('저장한 값을 보여주고, 다시 그려도 남아 있다', async () => {
    const settings = new KeyValueSettingsRepository(
      createMemoryStorage(),
      new FixedClock(new Date('2026-11-30T00:00:00Z')),
    );

    const first = await renderCard(settings);
    expect(await screen.findByText('아직 저장된 값이 없어요')).toBeOnTheScreen();

    await fireEvent.changeText(screen.getByLabelText('테스트 메모'), '살아남아라');
    await fireEvent.press(screen.getByRole('button', { name: '저장하기' }));
    expect(await screen.findByText(/저장된 값: “살아남아라”/)).toBeOnTheScreen();

    await first.unmount();
    await renderCard(settings);
    expect(await screen.findByText(/저장된 값: “살아남아라”/)).toBeOnTheScreen();
  });

  it('불러오기에 실패하면 알려 주고, 새로 저장은 할 수 있다', async () => {
    const settings: SettingsRepository = {
      get: jest.fn().mockRejectedValue(new Error('db locked')),
      set: jest.fn().mockResolvedValue(undefined),
    };

    await renderCard(settings);
    expect(await screen.findByText('불러오지 못했어요')).toBeOnTheScreen();
    expect(screen.getByLabelText('테스트 메모')).toHaveProp('editable', true);
  });

  it('저장에 실패하면 알려 주고, 저장된 값은 바꾸지 않는다', async () => {
    const working = new KeyValueSettingsRepository(
      createMemoryStorage(),
      new FixedClock(new Date('2026-11-30T00:00:00Z')),
    );
    await working.set('devMemo', '예전 값');
    const settings: SettingsRepository = {
      get: (key) => working.get(key),
      set: jest.fn().mockRejectedValue(new Error('disk full')),
    };

    await renderCard(settings);
    expect(await screen.findByText(/저장된 값: “예전 값”/)).toBeOnTheScreen();

    await fireEvent.changeText(screen.getByLabelText('테스트 메모'), '새 값');
    await fireEvent.press(screen.getByRole('button', { name: '저장하기' }));

    expect(await screen.findByText('저장하지 못했어요')).toBeOnTheScreen();
    expect(screen.getByText(/저장된 값: “예전 값”/)).toBeOnTheScreen();
    expect(screen.queryByText(/저장된 값: “새 값”/)).toBeNull();
  });
});

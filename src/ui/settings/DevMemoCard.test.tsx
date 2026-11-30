import { fireEvent, render, screen } from '@testing-library/react-native';

import { RepositoriesContext } from '@/data/RepositoriesContext';
import {
  KeyValueSettingsRepository,
  createMemoryStorage,
} from '@/data/settings/KeyValueSettingsRepository';
import { FixedClock } from '@/domain/shared/clock';

import { DevMemoCard } from './DevMemoCard';

function renderCard(settings: KeyValueSettingsRepository) {
  return render(
    <RepositoriesContext.Provider value={{ settings }}>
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

    first.unmount();
    await renderCard(settings);
    expect(await screen.findByText(/저장된 값: “살아남아라”/)).toBeOnTheScreen();
  });
});

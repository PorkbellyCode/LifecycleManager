import { act, fireEvent, render, screen } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { Pressable } from 'react-native';

import { RepositoriesContext } from '@/data/RepositoriesContext';
import type { BackupRepository } from '@/data/backup/BackupRepository';
import type { SmokingRecordRepository } from '@/data/records/SmokingRecordRepository';
import {
  KeyValueSettingsRepository,
  createMemoryStorage,
} from '@/data/settings/KeyValueSettingsRepository';
import { FixedClock } from '@/domain/shared/clock';

import { SettingsScreen } from './SettingsScreen';

const mockPush = jest.fn();
const mockFocusCallbacks: (() => void)[] = [];
jest.mock('expo-router', () => {
  const React = jest.requireActual('react');
  return {
    useRouter: () => ({ push: mockPush }),
    useFocusEffect: (cb: () => void) => {
      React.useEffect(() => {
        mockFocusCallbacks.push(cb);
        return cb();
      }, [cb]);
    },
  };
});

const TZ = 'Asia/Seoul';
const clock = new FixedClock(new Date('2026-11-30T05:00:00.000Z'));

function makeSettings() {
  return new KeyValueSettingsRepository(createMemoryStorage(), clock);
}

async function renderSettings(
  settings: KeyValueSettingsRepository,
  props: Partial<React.ComponentProps<typeof SettingsScreen>> = {},
) {
  const wrap = (node: ReactNode) => (
    <RepositoriesContext.Provider
      value={{
        settings,
        records: {} as SmokingRecordRepository,
        backup: {} as BackupRepository,
      }}
    >
      {node}
    </RepositoriesContext.Provider>
  );
  return render(wrap(<SettingsScreen clock={clock} timeZone={TZ} {...props} />));
}

beforeEach(() => {
  mockPush.mockClear();
  mockFocusCallbacks.length = 0;
});

describe('SettingsScreen', () => {
  it('shows stored profile and schedule', async () => {
    const settings = makeSettings();
    await settings.set('habitProfile', { usualDailyQuantity: 15, type: 'heated' });
    await settings.set('daySchedule', { wake: '06:00', sleep: '00:30' });
    await settings.set('lastExportedAt', '2026-11-30T05:05:00.000Z');
    await renderSettings(settings);
    expect(await screen.findByText('15개비')).toBeOnTheScreen();
    expect(screen.getByText('가열식')).toBeOnTheScreen();
    expect(screen.getByText('06:00')).toBeOnTheScreen();
    expect(screen.getByText('00:30')).toBeOnTheScreen();
    expect(screen.getByText('마지막 내보내기: 11월 30일 14:05')).toBeOnTheScreen();
  });

  it('shows dashes and defaults when nothing is stored', async () => {
    await renderSettings(makeSettings());
    expect(await screen.findByText('아직 내보낸 적 없어요')).toBeOnTheScreen();
    expect(screen.getAllByText('—')).toHaveLength(2);
    expect(screen.getByText('07:00')).toBeOnTheScreen();
    expect(screen.getByText('23:00')).toBeOnTheScreen();
  });

  it('opens editors', async () => {
    await renderSettings(makeSettings());
    await screen.findByText('아직 내보낸 적 없어요');
    await fireEvent.press(screen.getByRole('button', { name: '하루 평균' }));
    expect(mockPush).toHaveBeenLastCalledWith('/settings/habit');
    await fireEvent.press(screen.getByRole('button', { name: '유형' }));
    expect(mockPush).toHaveBeenLastCalledWith('/settings/habit');
    await fireEvent.press(screen.getByRole('button', { name: '기상' }));
    expect(mockPush).toHaveBeenLastCalledWith('/settings/day');
    await fireEvent.press(screen.getByRole('button', { name: '취침' }));
    expect(mockPush).toHaveBeenLastCalledWith('/settings/day');
  });

  it('re-reads when focused again', async () => {
    const settings = makeSettings();
    await renderSettings(settings);
    await screen.findByText('아직 내보낸 적 없어요');
    await settings.set('habitProfile', { usualDailyQuantity: 20, type: 'other' });
    await act(async () => {
      mockFocusCallbacks.at(-1)!();
    });
    expect(await screen.findByText('20개비')).toBeOnTheScreen();
  });

  it('data section can ask the screen to re-read', async () => {
    const settings = makeSettings();
    await renderSettings(settings, {
      dataSection: (onChanged) => (
        <Pressable accessibilityRole="button" accessibilityLabel="바뀜" onPress={onChanged} />
      ),
    });
    await screen.findAllByText('—');
    await settings.set('habitProfile', { usualDailyQuantity: 33, type: 'other' });
    await fireEvent.press(screen.getByRole('button', { name: '바뀜' }));
    expect(await screen.findByText('33개비')).toBeOnTheScreen();
  });
});

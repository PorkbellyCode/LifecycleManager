import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { RepositoriesContext } from '@/data/RepositoriesContext';
import type { BackupRepository } from '@/data/backup/BackupRepository';
import type { SmokingRecordRepository } from '@/data/records/SmokingRecordRepository';
import {
  KeyValueSettingsRepository,
  createMemoryStorage,
} from '@/data/settings/KeyValueSettingsRepository';
import { FixedClock } from '@/domain/shared/clock';

import { DayScheduleEditor } from './DayScheduleEditor';
import { HabitProfileEditor } from './HabitProfileEditor';

function setup() {
  const settings = new KeyValueSettingsRepository(
    createMemoryStorage(),
    new FixedClock(new Date('2026-11-30T05:00:00.000Z')),
  );
  const onDone = jest.fn();
  const wrap = (node: React.ReactNode) =>
    render(
      <RepositoriesContext.Provider
        value={{
          settings,
          records: {} as SmokingRecordRepository,
          backup: {} as BackupRepository,
        }}
      >
        {node}
      </RepositoriesContext.Provider>,
    );
  return { settings, onDone, wrap };
}

describe('HabitProfileEditor', () => {
  it('saves a changed profile and closes', async () => {
    const { settings, onDone, wrap } = setup();
    await settings.set('habitProfile', { usualDailyQuantity: 15, type: 'heated' });
    await wrap(<HabitProfileEditor onDone={onDone} />);
    expect(await screen.findByText('15개비')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: '하루 평균 줄이기' }));
    await fireEvent.press(screen.getByRole('radio', { name: '기타' }));
    await fireEvent.press(screen.getByRole('button', { name: '저장' }));
    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1));
    expect((await settings.get('habitProfile'))?.value).toEqual({
      usualDailyQuantity: 14,
      type: 'other',
    });
  });

  it('starts from defaults when nothing is stored', async () => {
    const { wrap, onDone } = setup();
    await wrap(<HabitProfileEditor onDone={onDone} />);
    expect(await screen.findByText('10개비')).toBeOnTheScreen();
    expect(screen.getByRole('radio', { name: '궐련' })).toBeSelected();
  });

  it('cancel closes without saving', async () => {
    const { settings, onDone, wrap } = setup();
    await settings.set('habitProfile', { usualDailyQuantity: 15, type: 'heated' });
    await wrap(<HabitProfileEditor onDone={onDone} />);
    await screen.findByText('15개비');
    await fireEvent.press(screen.getByRole('button', { name: '하루 평균 늘리기' }));
    await fireEvent.press(screen.getByRole('button', { name: '취소' }));
    expect(onDone).toHaveBeenCalledTimes(1);
    expect((await settings.get('habitProfile'))?.value.usualDailyQuantity).toBe(15);
  });
});

describe('DayScheduleEditor', () => {
  it('saves a normalized schedule', async () => {
    const { settings, onDone, wrap } = setup();
    await wrap(<DayScheduleEditor onDone={onDone} />);
    expect(await screen.findByDisplayValue('07:00')).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByLabelText('기상 시각'), '6:15');
    await fireEvent.press(screen.getByRole('button', { name: '저장' }));
    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1));
    expect((await settings.get('daySchedule'))?.value).toEqual({ wake: '06:15', sleep: '23:00' });
  });

  it('rejects equal times and does not save', async () => {
    const { settings, onDone, wrap } = setup();
    await wrap(<DayScheduleEditor onDone={onDone} />);
    await screen.findByDisplayValue('07:00');
    await fireEvent.changeText(screen.getByLabelText('기상 시각'), '23:00');
    await fireEvent.press(screen.getByRole('button', { name: '저장' }));
    expect(await screen.findByText('기상과 취침 시각이 달라야 해요')).toBeOnTheScreen();
    expect(onDone).not.toHaveBeenCalled();
    expect(await settings.get('daySchedule')).toBeUndefined();
  });

  it('cancel closes without saving', async () => {
    const { settings, onDone, wrap } = setup();
    await wrap(<DayScheduleEditor onDone={onDone} />);
    await screen.findByDisplayValue('07:00');
    await fireEvent.changeText(screen.getByLabelText('기상 시각'), '05:00');
    await fireEvent.press(screen.getByRole('button', { name: '취소' }));
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(await settings.get('daySchedule')).toBeUndefined();
  });
});

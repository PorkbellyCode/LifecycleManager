import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { RepositoriesContext } from '@/data/RepositoriesContext';
import type { BackupRepository } from '@/data/backup/BackupRepository';
import type { SmokingRecordRepository } from '@/data/records/SmokingRecordRepository';
import {
  KeyValueSettingsRepository,
  createMemoryStorage,
} from '@/data/settings/KeyValueSettingsRepository';
import type { SettingsRepository } from '@/data/settings/SettingsRepository';
import { FixedClock } from '@/domain/shared/clock';

import { OnboardingScreen } from './OnboardingScreen';

const clock = new FixedClock(new Date('2026-11-30T05:00:00.000Z'));

function makeSettings() {
  return new KeyValueSettingsRepository(createMemoryStorage(), clock);
}

async function renderOnboarding(settings: SettingsRepository) {
  const onDone = jest.fn();
  await render(
    <RepositoriesContext.Provider
      value={{
        settings,
        records: {} as SmokingRecordRepository,
        backup: {} as BackupRepository,
      }}
    >
      <OnboardingScreen clock={clock} onDone={onDone} />
    </RepositoriesContext.Provider>,
  );
  return { onDone };
}

async function toStep3() {
  await fireEvent.press(screen.getByRole('button', { name: '시작하기' }));
  await fireEvent.press(screen.getByRole('button', { name: '다음' }));
}

describe('OnboardingScreen', () => {
  it('shows principles first', async () => {
    await renderOnboarding(makeSettings());
    expect(screen.getByText('Lifecycle Manager')).toBeOnTheScreen();
    expect(screen.getByText('감시하지 않아요. 기록은 이 기기에만 남아요.')).toBeOnTheScreen();
    expect(
      screen.getByText('의료 상담을 대신하지 않아요. 도움이 필요하면 전문가와 이야기해 주세요.'),
    ).toBeOnTheScreen();
    expect(screen.getByText('1 / 3')).toBeOnTheScreen();
  });

  it('saves profile and schedule', async () => {
    const settings = makeSettings();
    const { onDone } = await renderOnboarding(settings);
    await fireEvent.press(screen.getByRole('button', { name: '시작하기' }));
    expect(screen.getByText('2 / 3')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: '하루 평균 늘리기' }));
    await fireEvent.press(screen.getByRole('button', { name: '하루 평균 늘리기' }));
    expect(screen.getByText('12개비')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('radio', { name: '가열식' }));
    await fireEvent.press(screen.getByRole('button', { name: '다음' }));

    expect(screen.getByText('3 / 3')).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByLabelText('기상 시각'), '6:30');
    await fireEvent.changeText(screen.getByLabelText('취침 시각'), '01:00');
    await fireEvent.press(screen.getByRole('button', { name: '완료' }));

    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1));
    expect((await settings.get('habitProfile'))?.value).toEqual({
      usualDailyQuantity: 12,
      type: 'heated',
    });
    expect((await settings.get('daySchedule'))?.value).toEqual({ wake: '06:30', sleep: '01:00' });
    expect((await settings.get('onboardingCompletedAt'))?.value).toBe('2026-11-30T05:00:00.000Z');
  });

  it('shows errors and does not save', async () => {
    const settings = makeSettings();
    const { onDone } = await renderOnboarding(settings);
    await toStep3();
    await fireEvent.changeText(screen.getByLabelText('기상 시각'), '25:00');
    await fireEvent.press(screen.getByRole('button', { name: '완료' }));
    expect(await screen.findByText('기상 시각을 07:00처럼 적어 주세요')).toBeOnTheScreen();

    await fireEvent.changeText(screen.getByLabelText('기상 시각'), '07:00');
    await fireEvent.changeText(screen.getByLabelText('취침 시각'), '07:00');
    await fireEvent.press(screen.getByRole('button', { name: '완료' }));
    expect(await screen.findByText('기상과 취침 시각이 달라야 해요')).toBeOnTheScreen();

    expect(onDone).not.toHaveBeenCalled();
    expect(await settings.get('onboardingCompletedAt')).toBeUndefined();
  });

  it('back keeps values', async () => {
    await renderOnboarding(makeSettings());
    await fireEvent.press(screen.getByRole('button', { name: '시작하기' }));
    await fireEvent.press(screen.getByRole('button', { name: '하루 평균 줄이기' }));
    await fireEvent.press(screen.getByRole('radio', { name: '기타' }));
    await fireEvent.press(screen.getByRole('button', { name: '다음' }));
    await fireEvent.press(screen.getByRole('button', { name: '이전' }));
    expect(screen.getByText('9개비')).toBeOnTheScreen();
    expect(screen.getByRole('radio', { name: '기타' })).toBeSelected();
  });

  it('decrease disabled at 1', async () => {
    await renderOnboarding(makeSettings());
    await fireEvent.press(screen.getByRole('button', { name: '시작하기' }));
    for (let i = 0; i < 9; i++) {
      await fireEvent.press(screen.getByRole('button', { name: '하루 평균 줄이기' }));
    }
    expect(screen.getByText('1개비')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: '하루 평균 줄이기' })).toBeDisabled();
  });

  it('save failure stays', async () => {
    const settings: SettingsRepository = {
      get: jest.fn(),
      set: jest.fn().mockRejectedValue(new Error('disk full')),
    };
    const { onDone } = await renderOnboarding(settings);
    await toStep3();
    await fireEvent.press(screen.getByRole('button', { name: '완료' }));
    expect(await screen.findByText('저장하지 못했어요')).toBeOnTheScreen();
    expect(onDone).not.toHaveBeenCalled();
    expect(screen.getByText('3 / 3')).toBeOnTheScreen();
  });
});

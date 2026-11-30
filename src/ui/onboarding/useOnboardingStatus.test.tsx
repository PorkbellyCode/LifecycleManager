import { renderHook, waitFor } from '@testing-library/react-native';

import {
  KeyValueSettingsRepository,
  createMemoryStorage,
} from '@/data/settings/KeyValueSettingsRepository';
import type { SettingsRepository } from '@/data/settings/SettingsRepository';
import { FixedClock } from '@/domain/shared/clock';

import { useOnboardingStatus } from './useOnboardingStatus';

const makeSettings = () =>
  new KeyValueSettingsRepository(createMemoryStorage(), new FixedClock(new Date()));

describe('useOnboardingStatus', () => {
  it('needed when not completed', async () => {
    const settings = makeSettings();
    const { result } = await renderHook(() => useOnboardingStatus(settings));
    await waitFor(() => expect(result.current).toBe('needed'));
  });

  it('loading while reading', async () => {
    const settings: SettingsRepository = { get: () => new Promise(() => {}), set: jest.fn() };
    const { result } = await renderHook(() => useOnboardingStatus(settings));
    expect(result.current).toBe('loading');
  });

  it('done when completed', async () => {
    const settings = makeSettings();
    await settings.set('onboardingCompletedAt', '2026-11-30T05:00:00.000Z');
    const { result } = await renderHook(() => useOnboardingStatus(settings));
    await waitFor(() => expect(result.current).toBe('done'));
  });

  it('done when reading fails (never blocks the app)', async () => {
    const settings: SettingsRepository = {
      get: jest.fn().mockRejectedValue(new Error('boom')),
      set: jest.fn(),
    };
    const { result } = await renderHook(() => useOnboardingStatus(settings));
    await waitFor(() => expect(result.current).toBe('done'));
  });
});

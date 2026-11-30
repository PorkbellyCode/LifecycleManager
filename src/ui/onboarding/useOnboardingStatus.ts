import { useEffect, useState } from 'react';

import type { SettingsRepository } from '@/data/settings/SettingsRepository';

export type OnboardingStatus = 'loading' | 'needed' | 'done';

/** 온보딩을 마쳤는지. 설정을 읽지 못해도 앱을 막지 않도록 'done'으로 본다. */
export function useOnboardingStatus(settings: SettingsRepository): OnboardingStatus {
  const [status, setStatus] = useState<OnboardingStatus>('loading');
  useEffect(() => {
    let cancelled = false;
    settings
      .get('onboardingCompletedAt')
      .then((stored) => {
        if (!cancelled) setStatus(stored ? 'done' : 'needed');
      })
      .catch(() => {
        if (!cancelled) setStatus('done');
      });
    return () => {
      cancelled = true;
    };
  }, [settings]);
  return status;
}

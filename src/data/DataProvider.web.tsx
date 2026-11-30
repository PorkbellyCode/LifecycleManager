import { useMemo, type ReactNode } from 'react';

import { systemClock } from '@/platform/systemClock';

import { RepositoriesContext, type Repositories } from './RepositoriesContext';
import {
  KeyValueSettingsRepository,
  createMemoryStorage,
  type KeyValueStorage,
} from './settings/KeyValueSettingsRepository';

function browserStorage(): KeyValueStorage {
  try {
    const storage = window.localStorage;
    const probe = '__lifecycle_probe__';
    storage.setItem(probe, '1');
    storage.removeItem(probe);
    return storage;
  } catch {
    return createMemoryStorage();
  }
}

/**
 * 웹 미리보기 전용 DataProvider. SQLite 대신 브라우저 저장소를 쓴다
 * (KeyValueSettingsRepository 주석 참고). 화면 코드는 네이티브와 똑같다.
 */
export function DataProvider({ children }: { children: ReactNode }) {
  const repositories = useMemo<Repositories>(
    () => ({ settings: new KeyValueSettingsRepository(browserStorage(), systemClock) }),
    [],
  );
  return (
    <RepositoriesContext.Provider value={repositories}>{children}</RepositoriesContext.Provider>
  );
}

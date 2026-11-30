import { useMemo, type ReactNode } from 'react';

import { UuidV7Generator } from '@/domain/shared/id';
import { systemClock } from '@/platform/systemClock';
import { systemRandom } from '@/platform/systemRandom';

import { RepositoriesContext, type Repositories } from './RepositoriesContext';
import { KeyValueBackupRepository } from './backup/KeyValueBackupRepository';
import { KeyValueSmokingRecordRepository } from './records/KeyValueSmokingRecordRepository';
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
  const repositories = useMemo<Repositories>(() => {
    const storage = browserStorage();
    const ids = new UuidV7Generator(systemClock, systemRandom);
    return {
      settings: new KeyValueSettingsRepository(storage, systemClock),
      records: new KeyValueSmokingRecordRepository(storage, systemClock, ids),
      backup: new KeyValueBackupRepository(storage, systemClock, ids),
    };
  }, []);
  return (
    <RepositoriesContext.Provider value={repositories}>{children}</RepositoriesContext.Provider>
  );
}

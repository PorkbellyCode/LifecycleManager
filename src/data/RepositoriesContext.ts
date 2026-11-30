import { createContext, useContext } from 'react';

import type { BackupRepository } from './backup/BackupRepository';
import type { SmokingRecordRepository } from './records/SmokingRecordRepository';
import type { SettingsRepository } from './settings/SettingsRepository';

/** 화면이 쓰는 Repository 묶음. W03부터 기록 Repository 등이 추가된다. */
export type Repositories = {
  settings: SettingsRepository;
  records: SmokingRecordRepository;
  backup: BackupRepository;
};

export const RepositoriesContext = createContext<Repositories | null>(null);

export function useRepositories(): Repositories {
  const repositories = useContext(RepositoriesContext);
  if (!repositories) throw new Error('DataProvider 안에서만 useRepositories를 쓸 수 있습니다');
  return repositories;
}

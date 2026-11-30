import { drizzle } from 'drizzle-orm/expo-sqlite';
import { useMigrations } from 'drizzle-orm/expo-sqlite/migrator';
import { openDatabaseSync } from 'expo-sqlite';
import { useMemo, type ReactNode } from 'react';

import { systemClock } from '@/domain/shared/clock';
import { UuidV7Generator } from '@/domain/shared/id';
import { systemRandom } from '@/platform/systemRandom';

import { DataStatusScreen } from './DataStatusScreen';
import migrations from './migrations/migrations';
import { RepositoriesContext, type Repositories } from './RepositoriesContext';
import * as schema from './schema';
import { SqliteSettingsRepository } from './settings/SqliteSettingsRepository';

const DATABASE_NAME = 'lifecycle.db';

let database: ReturnType<typeof drizzle<typeof schema>> | undefined;

function getDatabase() {
  database ??= drizzle(openDatabaseSync(DATABASE_NAME), { schema });
  return database;
}

/**
 * 앱 시작 시 SQLite를 열고 마이그레이션을 적용한 뒤 Repository를 내려준다.
 * 마이그레이션이 끝나기 전에는 화면을 그리지 않는다.
 */
export function DataProvider({ children }: { children: ReactNode }) {
  const db = getDatabase();
  const { success, error } = useMigrations(db, migrations);

  const repositories = useMemo<Repositories>(() => {
    const ids = new UuidV7Generator(systemClock, systemRandom);
    return { settings: new SqliteSettingsRepository(db, systemClock, ids) };
  }, [db]);

  if (error) return <DataStatusScreen error={error} />;
  if (!success) return <DataStatusScreen />;

  return (
    <RepositoriesContext.Provider value={repositories}>{children}</RepositoriesContext.Provider>
  );
}

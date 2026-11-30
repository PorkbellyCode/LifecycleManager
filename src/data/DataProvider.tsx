import { drizzle } from 'drizzle-orm/expo-sqlite';
import { useMigrations } from 'drizzle-orm/expo-sqlite/migrator';
import { openDatabaseSync } from 'expo-sqlite';
import { useMemo, useState, type ReactNode } from 'react';

import { UuidV7Generator } from '@/domain/shared/id';
import { systemClock } from '@/platform/systemClock';
import { systemRandom } from '@/platform/systemRandom';
// data → ui import는 여기 한 곳뿐이다 (준비 중·실패 화면)
import { DataStatusScreen } from '@/ui/DataStatusScreen';

import { SqliteBackupRepository } from './backup/SqliteBackupRepository';
import migrations from './migrations/migrations';
import { RepositoriesContext, type Repositories } from './RepositoriesContext';
import { SqliteSmokingRecordRepository } from './records/SqliteSmokingRecordRepository';
import * as schema from './schema';
import { SqliteSettingsRepository } from './settings/SqliteSettingsRepository';

const DATABASE_NAME = 'lifecycle.db';

type ExpoDatabase = ReturnType<typeof drizzle<typeof schema>>;
type OpenResult = { db: ExpoDatabase; error?: undefined } | { db?: undefined; error: Error };

let database: ExpoDatabase | undefined;

/** DB를 연다. 성공한 연결만 기억하고, 실패는 다음에 다시 시도할 수 있게 기억하지 않는다. */
function openDatabase(): OpenResult {
  try {
    if (!database) {
      const client = openDatabaseSync(DATABASE_NAME);
      // SQLite는 연결마다 외래 키 검사가 꺼져 있다. 테스트(better-sqlite3)와 같게 켠다.
      client.execSync('PRAGMA foreign_keys = ON');
      database = drizzle(client, { schema });
    }
    return { db: database };
  } catch (e) {
    return { error: e instanceof Error ? e : new Error(String(e)) };
  }
}

/**
 * 앱 시작 시 SQLite를 열고 마이그레이션을 적용한 뒤 Repository를 내려준다.
 * 마이그레이션이 끝나기 전에는 화면을 그리지 않는다. DB를 열지 못하면 안내 화면을 보여준다.
 */
export function DataProvider({ children }: { children: ReactNode }) {
  const [opened] = useState(openDatabase);
  if (opened.error) return <DataStatusScreen error={opened.error} />;
  return <MigratedDataProvider db={opened.db}>{children}</MigratedDataProvider>;
}

/** 열린 DB를 받아 마이그레이션한다. 훅 순서를 지키려고 DataProvider와 나눴다. */
function MigratedDataProvider({ db, children }: { db: ExpoDatabase; children: ReactNode }) {
  const { success, error } = useMigrations(db, migrations);

  const repositories = useMemo<Repositories>(() => {
    const ids = new UuidV7Generator(systemClock, systemRandom);
    return {
      settings: new SqliteSettingsRepository(db, systemClock, ids),
      records: new SqliteSmokingRecordRepository(db, systemClock, ids),
      backup: new SqliteBackupRepository(db, systemClock),
    };
  }, [db]);

  if (error) return <DataStatusScreen error={error} />;
  if (!success) return <DataStatusScreen />;

  return (
    <RepositoriesContext.Provider value={repositories}>{children}</RepositoriesContext.Provider>
  );
}

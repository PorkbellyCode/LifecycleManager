import type { BaseSQLiteDatabase } from 'drizzle-orm/sqlite-core';

import type * as schema from './schema';

/**
 * Repository가 받는 DB 타입. 앱은 expo-sqlite, 테스트는 better-sqlite3(Node)를 넣는다.
 * 둘 다 Drizzle의 동기식 SQLite 드라이버라 같은 Repository 코드가 그대로 돈다.
 */
export type AppDatabase = BaseSQLiteDatabase<'sync', any, typeof schema>;

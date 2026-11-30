import path from 'node:path';

import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';

import type { AppDatabase } from '../database';
import * as schema from '../schema';

/**
 * 테스트용: Node 인메모리 SQLite에 실제 마이그레이션을 적용한 DB.
 * 앱과 같은 마이그레이션 파일을 쓰므로 마이그레이션 자체도 함께 검증된다.
 * Jest(Node)에서만 쓴다. 앱 코드에서 import 하지 않는다.
 */
export function createTestDatabase(): { db: AppDatabase; close: () => void } {
  const sqlite = new Database(':memory:');
  const db = drizzle({ client: sqlite, schema });
  migrate(db, { migrationsFolder: path.join(__dirname, '..', 'migrations') });
  return { db, close: () => sqlite.close() };
}

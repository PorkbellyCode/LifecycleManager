import { asc } from 'drizzle-orm';

import { toUtcIso, type Clock } from '@/domain/shared/clock';

import type { AppDatabase } from '../database';
import { appSettings, habit, habitLog, habitLogRevision, smokingLogDetail } from '../schema';
import type { BackupRepository } from './BackupRepository';
import { BACKUP_FORMAT, BACKUP_SCHEMA_VERSION, type BackupFile } from './backupFormat';

/** 한 번에 넣는 행 수 (SQLite 변수 개수 제한을 넘지 않게 나눈다) */
const CHUNK = 100;

function chunks<T>(rows: T[]): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < rows.length; i += CHUNK) out.push(rows.slice(i, i + CHUNK));
  return out;
}

export class SqliteBackupRepository implements BackupRepository {
  constructor(
    private readonly db: AppDatabase,
    private readonly clock: Clock,
  ) {}

  async exportAll(): Promise<BackupFile> {
    const { db } = this;
    // 드라이버가 동기식이라 아래 읽기는 사이에 다른 쓰기가 끼지 않는다
    return {
      format: BACKUP_FORMAT,
      schemaVersion: BACKUP_SCHEMA_VERSION,
      exportedAt: toUtcIso(this.clock.now()),
      tables: {
        appSettings: db.select().from(appSettings).orderBy(asc(appSettings.id)).all(),
        habit: db.select().from(habit).orderBy(asc(habit.id)).all(),
        habitLog: db.select().from(habitLog).orderBy(asc(habitLog.id)).all(),
        smokingLogDetail: db
          .select()
          .from(smokingLogDetail)
          .orderBy(asc(smokingLogDetail.logId))
          .all() as BackupFile['tables']['smokingLogDetail'],
        habitLogRevision: db
          .select()
          .from(habitLogRevision)
          .orderBy(asc(habitLogRevision.id))
          .all(),
      },
    };
  }

  async restoreAll(backup: BackupFile): Promise<void> {
    const t = backup.tables;
    this.db.transaction((tx) => {
      tx.delete(habitLogRevision).run();
      tx.delete(smokingLogDetail).run();
      tx.delete(habitLog).run();
      tx.delete(habit).run();
      tx.delete(appSettings).run();
      for (const rows of chunks(t.habit)) tx.insert(habit).values(rows).run();
      for (const rows of chunks(t.habitLog)) tx.insert(habitLog).values(rows).run();
      for (const rows of chunks(t.smokingLogDetail)) tx.insert(smokingLogDetail).values(rows).run();
      for (const rows of chunks(t.habitLogRevision)) tx.insert(habitLogRevision).values(rows).run();
      for (const rows of chunks(t.appSettings)) tx.insert(appSettings).values(rows).run();
    });
  }

  async deleteAll(): Promise<void> {
    this.db.transaction((tx) => {
      tx.delete(habitLogRevision).run();
      tx.delete(smokingLogDetail).run();
      tx.delete(habitLog).run();
      tx.delete(appSettings).run();
    });
  }
}

import { toUtcIso, type Clock } from '@/domain/shared/clock';
import type { IdGenerator } from '@/domain/shared/id';

import {
  RECORDS_KEY,
  REVISIONS_KEY,
  type StoredRecord,
  type StoredRevision,
} from '../records/KeyValueSmokingRecordRepository';
import type { SmokingType } from '../records/SmokingRecordRepository';
import { SMOKING_HABIT_ID } from '../records/habitIds';
import type { KeyValueStorage } from '../settings/KeyValueSettingsRepository';
import { SETTING_KEYS, type SettingKey } from '../settings/SettingsRepository';
import type { BackupRepository } from './BackupRepository';
import { BACKUP_FORMAT, BACKUP_SCHEMA_VERSION, type BackupFile } from './backupFormat';

// KeyValueSettingsRepository의 키 접두사와 같아야 한다
const SETTINGS_PREFIX = 'lifecycle.settings.';

/** 웹에는 습관 표가 없다. 마이그레이션이 심는 고정 행(0001)과 같은 값을 내보낸다. */
const SMOKING_HABIT_ROW = {
  id: SMOKING_HABIT_ID,
  createdAt: '2026-11-30T00:00:00.000Z',
  updatedAt: '2026-11-30T00:00:00.000Z',
  key: 'smoking',
  unit: 'count',
  direction: 'decrease',
};

function loadArray<T>(storage: KeyValueStorage, key: string): T[] {
  const raw = storage.getItem(key);
  if (raw == null) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

const byId = <T extends { id: string }>(a: T, b: T): number =>
  a.id < b.id ? -1 : a.id > b.id ? 1 : 0;

/**
 * 웹 미리보기용 백업 저장소 (localStorage). SqliteBackupRepository와 같은 파일 내용을 주고받는다.
 */
export class KeyValueBackupRepository implements BackupRepository {
  constructor(
    private readonly storage: KeyValueStorage,
    private readonly clock: Clock,
    private readonly ids: IdGenerator,
  ) {}

  async exportAll(): Promise<BackupFile> {
    const records = loadArray<StoredRecord>(this.storage, RECORDS_KEY);
    const revisions = loadArray<StoredRevision>(this.storage, REVISIONS_KEY);

    const appSettings: BackupFile['tables']['appSettings'] = [];
    for (const key of SETTING_KEYS) {
      const raw = this.storage.getItem(SETTINGS_PREFIX + key);
      if (raw == null) continue;
      try {
        const stored = JSON.parse(raw) as { value: unknown; updatedAt: string };
        appSettings.push({
          id: this.ids.next(),
          createdAt: stored.updatedAt,
          updatedAt: stored.updatedAt,
          key,
          value: JSON.stringify(stored.value),
        });
      } catch {
        // 깨진 설정은 없는 것으로 본다 (읽기와 같다)
      }
    }

    const sortedRecords = [...records].sort(byId);
    return {
      format: BACKUP_FORMAT,
      schemaVersion: BACKUP_SCHEMA_VERSION,
      exportedAt: toUtcIso(this.clock.now()),
      tables: {
        appSettings: appSettings.sort(byId),
        habit: [{ ...SMOKING_HABIT_ROW }],
        habitLog: sortedRecords.map((r) => ({
          id: r.id,
          createdAt: r.createdAt,
          updatedAt: r.updatedAt,
          habitId: SMOKING_HABIT_ID,
          occurredAt: r.occurredAt,
          recordedAt: r.recordedAt,
          tz: r.timeZone,
          quantity: r.quantity,
          trigger: r.trigger,
          memo: r.memo,
          deletedAt: r.deletedAt,
        })),
        smokingLogDetail: sortedRecords.map((r) => ({ logId: r.id, type: r.type })),
        habitLogRevision: [...revisions].sort(byId).map((r) => ({
          id: r.id,
          createdAt: r.createdAt,
          updatedAt: r.createdAt,
          logId: r.logId,
          // SQLite의 update()가 쓰는 snapshot 모양
          snapshot: JSON.stringify({
            occurredAt: r.before.occurredAt,
            tz: r.before.timeZone,
            quantity: r.before.quantity,
            trigger: r.before.trigger,
            memo: r.before.memo,
            detail: { type: r.before.type },
          }),
        })),
      },
    };
  }

  async restoreAll(backup: BackupFile): Promise<void> {
    const t = backup.tables;
    // 새 값을 모두 만든 뒤 마지막에 쓴다. 중간에 던지면 아무것도 바뀌지 않는다.
    const detailByLog = new Map(t.smokingLogDetail.map((d) => [d.logId, d.type]));
    const records: StoredRecord[] = t.habitLog.map((l) => {
      const type = detailByLog.get(l.id);
      if (!type) throw new Error(`기록 ${l.id}의 상세가 없어요`);
      return {
        id: l.id,
        createdAt: l.createdAt,
        updatedAt: l.updatedAt,
        deletedAt: l.deletedAt,
        occurredAt: l.occurredAt,
        recordedAt: l.recordedAt,
        timeZone: l.tz,
        quantity: l.quantity,
        type,
        trigger: l.trigger,
        memo: l.memo,
      };
    });
    // 저장 순서가 곧 수정 순서다 (SQLite의 createdAt, id 순과 같게)
    const revisions: StoredRevision[] = [...t.habitLogRevision]
      .sort((a, b) =>
        a.createdAt === b.createdAt ? byId(a, b) : a.createdAt < b.createdAt ? -1 : 1,
      )
      .map((r) => {
        const s = JSON.parse(r.snapshot) as {
          occurredAt: string;
          tz: string;
          quantity: number;
          trigger: string | null;
          memo: string | null;
          detail: { type: SmokingType };
        };
        return {
          id: r.id,
          logId: r.logId,
          createdAt: r.createdAt,
          before: {
            occurredAt: s.occurredAt,
            timeZone: s.tz,
            quantity: s.quantity,
            type: s.detail.type,
            trigger: s.trigger,
            memo: s.memo,
          },
        };
      });
    const settings = new Map<SettingKey, string>();
    for (const row of t.appSettings) {
      if (!(SETTING_KEYS as readonly string[]).includes(row.key)) continue; // 모르는 키는 무시
      settings.set(
        row.key as SettingKey,
        JSON.stringify({ value: JSON.parse(row.value), updatedAt: row.updatedAt }),
      );
    }

    this.storage.setItem(RECORDS_KEY, JSON.stringify(records));
    this.storage.setItem(REVISIONS_KEY, JSON.stringify(revisions));
    for (const key of SETTING_KEYS) {
      const value = settings.get(key);
      if (value === undefined) this.storage.removeItem(SETTINGS_PREFIX + key);
      else this.storage.setItem(SETTINGS_PREFIX + key, value);
    }
  }

  async deleteAll(): Promise<void> {
    this.storage.removeItem(RECORDS_KEY);
    this.storage.removeItem(REVISIONS_KEY);
    for (const key of SETTING_KEYS) this.storage.removeItem(SETTINGS_PREFIX + key);
  }
}

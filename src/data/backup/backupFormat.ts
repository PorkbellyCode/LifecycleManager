import { z } from 'zod';

import { localDateTimeParts } from '@/domain/habit/day';

import { SMOKING_HABIT_ID } from '../records/habitIds';

export const BACKUP_FORMAT = 'lifecycle-manager-backup';
export const BACKUP_SCHEMA_VERSION = 1;

/** toUtcIso가 만드는 24자 형식. 저장소가 문자열 순서로 시각을 비교하므로 형식이 다르면 안 된다. */
const utcIso = z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
const nonEmpty = z.string().min(1);

const rowBase = { id: nonEmpty, createdAt: utcIso, updatedAt: utcIso };

const backupSchema = z.object({
  format: z.literal(BACKUP_FORMAT),
  schemaVersion: z.literal(BACKUP_SCHEMA_VERSION),
  exportedAt: utcIso,
  tables: z.object({
    appSettings: z.array(z.object({ ...rowBase, key: nonEmpty, value: z.string() })),
    habit: z.array(
      z.object({ ...rowBase, key: nonEmpty, unit: z.string(), direction: z.string() }),
    ),
    habitLog: z.array(
      z.object({
        ...rowBase,
        habitId: nonEmpty,
        occurredAt: utcIso,
        recordedAt: utcIso,
        tz: nonEmpty,
        quantity: z.number().int().min(1),
        trigger: z.string().nullable(),
        memo: z.string().nullable(),
        deletedAt: utcIso.nullable(),
      }),
    ),
    smokingLogDetail: z.array(
      z.object({ logId: nonEmpty, type: z.enum(['cigarette', 'heated', 'other']) }),
    ),
    habitLogRevision: z.array(z.object({ ...rowBase, logId: nonEmpty, snapshot: z.string() })),
  }),
});

export type BackupFile = z.infer<typeof backupSchema>;

export type ParseResult =
  | { ok: true; backup: BackupFile }
  | { ok: false; reason: 'notJson' | 'notBackup' | 'newerVersion' | 'invalid' };

const isJson = (text: string): boolean => {
  try {
    JSON.parse(text);
    return true;
  } catch {
    return false;
  }
};

const hasDuplicates = (values: string[]): boolean => new Set(values).size !== values.length;

/** 스키마를 통과한 뒤 표 사이의 관계를 확인한다 */
function relationsOk(b: BackupFile): boolean {
  const { appSettings, habit, habitLog, smokingLogDetail, habitLogRevision } = b.tables;
  if (hasDuplicates(appSettings.map((r) => r.id))) return false;
  if (hasDuplicates(habit.map((r) => r.id))) return false;
  if (hasDuplicates(habitLog.map((r) => r.id))) return false;
  if (hasDuplicates(habitLogRevision.map((r) => r.id))) return false;
  if (hasDuplicates(appSettings.map((r) => r.key))) return false;
  if (hasDuplicates(smokingLogDetail.map((r) => r.logId))) return false;

  const habitIds = new Set(habit.map((r) => r.id));
  if (!habitIds.has(SMOKING_HABIT_ID)) return false;
  const logIds = new Set(habitLog.map((r) => r.id));
  if (!habitLog.every((r) => habitIds.has(r.habitId))) return false;
  // detail은 log마다 정확히 하나 (중복은 위에서 막았으므로 개수와 소속만 본다)
  if (smokingLogDetail.length !== habitLog.length) return false;
  if (!smokingLogDetail.every((r) => logIds.has(r.logId))) return false;
  if (!habitLogRevision.every((r) => logIds.has(r.logId))) return false;
  return (
    appSettings.every((r) => isJson(r.value)) && habitLogRevision.every((r) => isJson(r.snapshot))
  );
}

/** 파일 텍스트를 읽어 검증한다. 어떤 입력에도 throw 하지 않는다. */
export function parseBackup(text: string): ParseResult {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, reason: 'notJson' };
  }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return { ok: false, reason: 'notBackup' };
  }
  const obj = raw as Record<string, unknown>;
  if (obj.format !== BACKUP_FORMAT) return { ok: false, reason: 'notBackup' };
  const version = obj.schemaVersion;
  if (typeof version === 'number' && Number.isInteger(version) && version > BACKUP_SCHEMA_VERSION) {
    return { ok: false, reason: 'newerVersion' };
  }
  const parsed = backupSchema.safeParse(raw);
  if (!parsed.success || !relationsOk(parsed.data)) return { ok: false, reason: 'invalid' };
  return { ok: true, backup: parsed.data };
}

export function serializeBackup(backup: BackupFile): string {
  return JSON.stringify(backup, null, 2);
}

/** 가져오기 확인 카드에 보여 줄 요약. 지운 기록은 세지 않는다. */
export function summarizeBackup(backup: BackupFile): { recordCount: number; exportedAt: Date } {
  return {
    recordCount: backup.tables.habitLog.filter((r) => r.deletedAt === null).length,
    exportedAt: new Date(backup.exportedAt),
  };
}

/** lifecycle-backup-20261130-1405.json (기기 현지 시각) */
export function backupFileName(now: Date, timeZone: string): string {
  const p = localDateTimeParts(now, timeZone);
  const two = (n: number) => String(n).padStart(2, '0');
  return `lifecycle-backup-${p.year}${two(p.month)}${two(p.day)}-${two(p.hour)}${two(p.minute)}.json`;
}

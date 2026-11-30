import { z } from 'zod';

import { localDateTimeParts } from '@/domain/habit/day';

import { SMOKING_HABIT_ID } from '../records/habitIds';

export const BACKUP_FORMAT = 'lifecycle-manager-backup';
export const BACKUP_SCHEMA_VERSION = 1;

/** toUtcIso가 만드는 24자 형식. 저장소가 문자열 순서로 시각을 비교하므로 형식이 다르면 안 된다. */
const utcIso = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/)
  // 2026-13-45처럼 형식만 맞는 불가능한 날짜를 거른다 (다시 만든 ISO와 같아야 한다)
  .refine((s) => {
    const t = Date.parse(s);
    return !Number.isNaN(t) && new Date(t).toISOString() === s;
  });
const nonEmpty = z.string().min(1);
/** 기기가 아는 IANA 시간대. 모르는 이름이면 시각 표시가 매번 터지므로 가져오기 전에 거른다. */
const timeZone = nonEmpty.refine((zone) => {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: zone });
    return true;
  } catch {
    return false;
  }
});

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
        tz: timeZone,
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

/** 수정 이력 snapshot의 모양 (SqliteSmokingRecordRepository.update가 쓰는 것). 읽을 때 터지지 않게 미리 확인한다. */
const snapshotSchema = z.object({
  occurredAt: utcIso,
  tz: timeZone,
  quantity: z.number().int().min(1),
  trigger: z.string().nullable(),
  memo: z.string().nullable(),
  detail: z.object({ type: z.enum(['cigarette', 'heated', 'other']) }),
});

function snapshotOk(text: string): boolean {
  try {
    return snapshotSchema.safeParse(JSON.parse(text)).success;
  } catch {
    return false;
  }
}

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
    appSettings.every((r) => isJson(r.value)) &&
    habitLogRevision.every((r) => snapshotOk(r.snapshot))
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

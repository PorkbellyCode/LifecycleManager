import { index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';

import { commonColumns } from './common';

import { SMOKING_HABIT_ID } from '../records/habitIds';

export { SMOKING_HABIT_ID };

/** 추적하는 습관 (W03은 smoking 하나). 새 습관은 행만 추가하면 된다. */
export const habit = sqliteTable('habit', {
  ...commonColumns(),
  key: text('key').notNull().unique(),
  unit: text('unit').notNull(),
  direction: text('direction').notNull(),
});

/** 습관 기록 한 건. occurred_at은 실제 일어난 때, recorded_at은 앱에 적은 때 (둘 다 UTC ISO). */
export const habitLog = sqliteTable(
  'habit_log',
  {
    ...commonColumns(),
    habitId: text('habit_id')
      .notNull()
      .references(() => habit.id),
    occurredAt: text('occurred_at').notNull(),
    recordedAt: text('recorded_at').notNull(),
    tz: text('tz').notNull(),
    quantity: integer('quantity').notNull().default(1),
    trigger: text('trigger'),
    memo: text('memo'),
    deletedAt: text('deleted_at'),
  },
  (t) => [index('habit_log_habit_occurred_idx').on(t.habitId, t.occurredAt)],
);

/** 흡연 기록의 추가 정보 (종류). habit_log와 1:1. */
export const smokingLogDetail = sqliteTable('smoking_log_detail', {
  logId: text('log_id')
    .primaryKey()
    .references(() => habitLog.id),
  type: text('type').notNull(),
});

/**
 * 기록을 고치기 전 값 (수정 한 번에 한 행). 습관 공통 테이블이라 흡연 전용 값은 snapshot.detail 안에만 둔다.
 * snapshot: JSON {occurredAt(UTC ISO), tz, quantity, trigger, memo, detail: {...}}
 * created_at이 수정한 시각이다.
 */
export const habitLogRevision = sqliteTable(
  'habit_log_revision',
  {
    ...commonColumns(),
    logId: text('log_id')
      .notNull()
      .references(() => habitLog.id),
    snapshot: text('snapshot').notNull(),
  },
  (t) => [index('habit_log_revision_log_created_idx').on(t.logId, t.createdAt)],
);

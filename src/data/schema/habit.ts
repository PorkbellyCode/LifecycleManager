import { index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';

import { commonColumns } from './common';

/** 마이그레이션이 심는 흡연 습관 행의 고정 ID. */
export const SMOKING_HABIT_ID = '00000000-0000-7000-8000-000000000001';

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

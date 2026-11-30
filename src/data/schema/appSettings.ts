import { sqliteTable, text } from 'drizzle-orm/sqlite-core';

import { commonColumns } from './common';

/**
 * 앱 설정 (키-값). value는 JSON 문자열.
 * 설정 하나를 바꿀 때 행 전체를 덮지 않고 그 키만 바꾸며, 키마다 updated_at이 남는다.
 */
export const appSettings = sqliteTable('app_settings', {
  ...commonColumns(),
  key: text('key').notNull().unique(),
  value: text('value').notNull(),
});

import { text } from 'drizzle-orm/sqlite-core';

/**
 * 모든 테이블이 갖는 공통 컬럼 (IMPLEMENTATION_PLAN W02, 7.1).
 * - id: 문자열 UUID v7. 자동 증가 숫자를 쓰지 않는다 (2부 서버 동기화 시 충돌 방지).
 * - created_at / updated_at: UTC ISO 8601 문자열 (toUtcIso). 사용자 시간대가 필요한 행은
 *   테이블에 따로 `tz` 컬럼(IANA 이름, 예: Asia/Seoul)을 둔다 — W03 habit_log부터.
 *
 * 사용: sqliteTable('name', { ...commonColumns(), ... })
 */
export function commonColumns() {
  return {
    id: text('id').primaryKey(),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  };
}

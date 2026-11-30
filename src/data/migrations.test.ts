import { sql } from 'drizzle-orm';
import fs from 'node:fs';
import path from 'node:path';

import { createTestDatabase } from './testing/createTestDatabase';
import migrations from './migrations/migrations';

/**
 * 앱은 migrations.js가 번들에 넣은 SQL 문자열로 마이그레이션한다 (babel inline-import).
 * 테스트 DB는 폴더의 .sql 파일을 직접 읽는다. 둘이 어긋나면 테스트만 통과하고 앱은 깨지므로 같은지 확인한다.
 */
describe('번들된 마이그레이션', () => {
  const folder = path.join(__dirname, 'migrations');
  const journal = JSON.parse(
    fs.readFileSync(path.join(folder, 'meta', '_journal.json'), 'utf8'),
  ) as {
    entries: { idx: number; tag: string }[];
  };
  const bundled = migrations.migrations as Record<string, unknown>;

  it('journal에 마이그레이션이 하나 이상 있다', () => {
    expect(journal.entries.length).toBeGreaterThan(0);
    expect(migrations.journal.entries).toEqual(journal.entries);
  });

  it.each(journal.entries.map((entry) => [entry.tag, entry.idx] as const))(
    '%s 가 .sql 파일 내용 그대로 들어 있다',
    (tag, idx) => {
      const key = `m${String(idx).padStart(4, '0')}`;
      const fromDisk = fs.readFileSync(path.join(folder, `${tag}.sql`), 'utf8');
      expect(typeof bundled[key]).toBe('string');
      expect(bundled[key]).toBe(fromDisk);
    },
  );

  it('journal에 없는 마이그레이션이 번들에 끼어 있지 않다', () => {
    const expected = journal.entries.map((e) => `m${String(e.idx).padStart(4, '0')}`).sort();
    expect(Object.keys(bundled).sort()).toEqual(expected);
  });
});

describe('마이그레이션 결과', () => {
  it('habit_log_revision 테이블이 만들어진다', () => {
    const testDb = createTestDatabase();
    try {
      const names = testDb.db
        .all<{ name: string }>(sql`SELECT name FROM sqlite_master WHERE type = 'table'`)
        .map((r) => r.name);
      expect(names).toContain('habit_log_revision');
    } finally {
      testDb.close();
    }
  });
});

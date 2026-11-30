import { defineConfig } from 'drizzle-kit';

// 스키마를 바꾼 뒤 `npm run db:generate` 로 마이그레이션을 만든다.
// 만든 마이그레이션은 앱 시작 시 DataProvider가 적용한다.
export default defineConfig({
  dialect: 'sqlite',
  driver: 'expo',
  schema: './src/data/schema/index.ts',
  out: './src/data/migrations',
});

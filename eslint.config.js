// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');
const eslintPluginPrettierRecommended = require('eslint-plugin-prettier/recommended');

module.exports = defineConfig([
  expoConfig,
  eslintPluginPrettierRecommended,
  {
    ignores: [
      'dist/*',
      '.expo/*',
      'node_modules/*',
      'coverage/*',
      'docs/*',
      'src/data/migrations/*',
    ],
  },
  {
    // CLAUDE.md 규칙: domain은 순수 TypeScript
    files: ['src/domain/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['react', 'react-*', 'react/*'],
              message: 'src/domain은 순수 TS입니다. React를 import하지 마세요.',
            },
            {
              group: ['expo', 'expo-*', '@expo/*'],
              message: 'src/domain에서 expo-*를 import하지 마세요.',
            },
            {
              group: ['drizzle-orm', 'drizzle-orm/*'],
              message: 'DB 접근은 src/data에서만 합니다.',
            },
            {
              group: ['@/data/*', '@/platform/*', '@/ui/*', '@/app/*'],
              message: 'src/domain은 다른 층에 의존하지 않습니다.',
            },
          ],
        },
      ],
      'no-restricted-properties': [
        'error',
        { object: 'Date', property: 'now', message: 'Clock을 주입받아 사용하세요.' },
        { object: 'Math', property: 'random', message: 'Random을 주입받아 사용하세요.' },
      ],
      'no-restricted-syntax': [
        'error',
        {
          // new Date()는 지금 시각을 읽는다. new Date(값)은 괜찮다
          selector: "NewExpression[callee.name='Date'][arguments.length=0]",
          message: 'Clock을 주입받아 사용하세요.',
        },
      ],
    },
  },

  {
    // CLAUDE.md 규칙: 화면에서 SQL·Drizzle 직접 사용 금지. Repository(useRepositories)를 쓴다
    files: ['src/app/**/*.{ts,tsx}', 'src/ui/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: [
                'drizzle-orm',
                'drizzle-orm/*',
                'expo-sqlite',
                'expo-sqlite/*',
                '@/data/schema*',
                '@/data/database',
                '@/data/testing/*',
                '**/data/schema*',
                '**/data/testing/*',
                '**/data/database',
              ],
              message: 'DB 접근은 src/data의 Repository를 통해서만 합니다.',
            },
          ],
        },
      ],
    },
  },
]);

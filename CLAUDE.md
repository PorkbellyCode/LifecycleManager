# Lifecycle Manager — AI 작업 규칙

흡연 습관 감축 앱 (1부: 로컬 MVP, 서버 없음). 기획·설계는 `docs/` 를 본다.

- `docs/PRD.md` — 제품 요구사항
- `docs/TECH_STACK.md` — 기술 스택, 폴더 구조(4장), 테스트 전략(7장), 빌드(8장)
- `docs/IMPLEMENTATION_PLAN.md` — 주말(W01~W16) 단위 구현 계획. 작업은 해당 주말 섹션을 기준으로 한다.
- Expo 일반 규칙은 `AGENTS.md` 를 따른다.

## 반드시 지킬 규칙 (IMPLEMENTATION_PLAN 1.2장)

- `src/domain/` 은 순수 TypeScript. React, Drizzle, expo-* import 금지. (ESLint가 막는다)
- 현재 시각은 `Clock`, 난수는 `Random`, ID는 `IdGenerator` 를 주입받는다. `Date.now()`·`Math.random()` 직접 호출 금지. (domain에서는 ESLint가 막는다)
- 날짜를 문자열로 비교하지 않는다. "하루"는 자정이 아니라 사용자의 기상·취침 시간 기준이다.
- DB 접근은 `src/data/` 의 Repository를 통해서만 한다. 화면에서 SQL·Drizzle 직접 사용 금지.
- 기록은 지우지 않고 이력을 남긴다 (`deleted_at`, Revision).
- 화면·문구는 흡연 전용이어도 되지만, `domain/plan`·`domain/reward`·`domain/character`·하루 경계 같은 핵심 로직에는 "담배·개비" 같은 흡연 전용 이름을 쓰지 않는다 (IMPLEMENTATION_PLAN 7.2장).
- Expo Go에서 돌지 않는 서드파티 네이티브 라이브러리는 추가 전에 반드시 물어본다.
- 흡연했다고 보상을 회수하거나 비난하는 문구·로직을 만들지 않는다.

## 폴더

```
src/app/        Expo Router 화면. (tabs)/ 에 탭 5개
src/domain/     순수 TS 도메인 로직 (shared/clock.ts 등)
src/data/       Drizzle 스키마, 마이그레이션, Repository
src/platform/   expo-notifications 등 OS 어댑터
src/ui/         공용 컴포넌트, 디자인 토큰(tokens.js), global.css
content/        캐릭터 카탈로그 등 정적 데이터
docs/           PRD, TECH_STACK, IMPLEMENTATION_PLAN
```

`@/` 는 `src/` 를 가리킨다 (예: `import { useThemeColors } from '@/ui/useThemeColors'`).

## 패키지·확인 명령

- 패키지 추가는 `npx expo install <pkg>` (SDK 58에 맞는 버전을 고른다).
- 작업을 끝냈다고 말하기 전에 모두 통과시킨다:
  - `npm test`
  - `npx tsc --noEmit`
  - `npm run lint`
- 도메인 순수 함수는 테스트를 먼저 쓴다. 테스트 파일은 대상 옆에 `*.test.ts(x)` 로 둔다.

## 스타일

- NativeWind(`className`)를 쓴다. 색·글자 크기는 `src/ui/tokens.js` 역할 토큰(`bg ink muted line fill primary success danger onPrimary`)을 쓴다. 색 값을 화면에 직접 쓰지 않는다. JS로 색이 필요하면 `useThemeColors()`. 디자인 원칙은 `docs/superpowers/specs/2026-11-30-design-concept-design.md`.
- 화면 문구는 한국어.

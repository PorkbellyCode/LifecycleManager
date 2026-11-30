# W03 원탭 기록 + 하루 경계 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Home의 '기록하기' 버튼 한 번으로 기록이 저장되고, 사용자의 기상·취침 시간 기준 "오늘" 개수와 목록이 바로 보인다.

**Architecture:** `src/domain/habit/day.ts`에 하루 경계 순수 함수(시간대 + 기상·취침 → 하루 날짜, 하루의 시작·끝 시각). `src/data/`에 `habit`·`habit_log`·`smoking_log_detail` 테이블과 `SmokingRecordRepository`(SQLite 구현 + 웹 미리보기용 localStorage 구현). `src/ui/home/`의 화면이 Repository와 하루 경계 함수를 조합한다.

**Tech Stack:** Expo SDK 58, TypeScript strict, Drizzle + expo-sqlite (테스트는 better-sqlite3), NativeWind, Jest + @testing-library/react-native. 새 패키지 없음 (시간대는 내장 `Intl`).

**Spec:** `docs/IMPLEMENTATION_PLAN.md` W03 절, `docs/PRD.md` 5.2·6.1·8장, `docs/superpowers/specs/2026-11-30-design-concept-design.md`.

## Global Constraints

- `src/domain/`은 순수 TS. React·Drizzle·expo-* import, `Date.now()`·`new Date()`(인자 없는)·`Math.random()` 금지. 시각은 `Clock`, ID는 `IdGenerator` 주입.
- 하루 경계 함수·`domain/habit` 공통 부분에는 "smoking/cigarette/개비" 이름 금지. 흡연 전용 값은 data·ui·`domain/habit/smoking/`에만.
- DB 시각 컬럼은 UTC ISO 문자열(`toUtcIso`). 사용자 시간대는 `habit_log.tz`(IANA 이름).
- 기록은 지우지 않는다: 되돌리기는 `deleted_at` 소프트 삭제.
- 색은 역할 토큰 className만 (`bg ink muted line fill primary success danger onPrimary`). 숫자는 `tabular-nums`(`style={{ fontVariant: ['tabular-nums'] }}`).
- 문구는 한국어, 담백하게: "기록했어요", "기록 없음", "되돌리기". 비난·압박 문구 금지. 목표 초과도 중립색.
- 확인 명령: `npm test`, `npx tsc --noEmit`, `npm run lint` 모두 통과.

## 하루 경계 규칙 (이 계획이 정한 것)

- 입력: `DaySchedule = { wake: TimeOfDay; sleep: TimeOfDay }`, `TimeOfDay = { hour: number; minute: number }`.
- 경계 시각 = 취침→기상 사이 **수면 구간의 한가운데** (자정을 넘으면 넘는 대로). 예: 취침 23:00·기상 07:00 → 03:00, 취침 02:00·기상 07:00 → 04:30, 취침 22:00·기상 06:00 → 02:00. 취침 == 기상이면 기상 시각.
- 어떤 순간의 "하루" = 그 시간대의 현지 시각에서 경계 시각을 뺀 날짜. 즉 경계 이전 새벽 기록은 전날.
- 기본 일정(설정 없을 때): 기상 07:00, 취침 23:00. W05 온보딩에서 사용자가 바꾼다.

## Review Focus

1. 시간대가 바뀐 경우(서울→LA): 같은 순간이 시간대에 따라 다른 하루가 된다 → Task 1 테스트.
2. 경계를 걸친 연·월말(12/31 → 1/1, 2월 말) → Task 1 테스트.
3. 버튼 연타: 두 번 탭하면 두 개 저장, 화면이 멈추지 않음 → Task 4 테스트.
4. 화면을 켜 둔 채 경계 시각이 지나면 "오늘"이 새 하루로 바뀜 (1분마다 다시 계산) → Task 4 테스트.
5. 저장 실패 시 앱이 죽지 않고 "저장하지 못했어요" 표시 → Task 4 테스트.

---

### Task 1: 하루 경계 순수 함수 (`domain/habit/day.ts`)

**Files:**
- Create: `src/domain/habit/day.ts`, `src/domain/habit/day.test.ts`

**Interfaces — Produces:**
```ts
export type TimeOfDay = { hour: number; minute: number };
export type DaySchedule = { wake: TimeOfDay; sleep: TimeOfDay };
export type LocalDate = { year: number; month: number; day: number }; // month 1~12
export const DEFAULT_DAY_SCHEDULE: DaySchedule; // wake 07:00, sleep 23:00
export function parseTimeOfDay(text: string): TimeOfDay; // "07:30" → {7,30}; 잘못되면 throw
export function dayBoundaryMinutes(schedule: DaySchedule): number; // 0~1439
export function localDateTimeParts(instant: Date, timeZone: string): LocalDate & TimeOfDay;
export function dayOf(instant: Date, timeZone: string, schedule: DaySchedule): LocalDate;
export function dayRange(day: LocalDate, timeZone: string, schedule: DaySchedule): { start: Date; end: Date }; // [start, end)
export function isSameLocalDate(a: LocalDate, b: LocalDate): boolean;
export function compareLocalDate(a: LocalDate, b: LocalDate): number;
export function addDays(day: LocalDate, n: number): LocalDate;
```

- [ ] **Step 1: 실패하는 테스트 작성** (`Asia/Seoul`은 UTC+9, DST 없음)
  - `dayBoundaryMinutes`: 23:00/07:00 → 180, 02:00/07:00 → 270, 22:00/06:00 → 120, 07:00/07:00 → 420.
  - 취침 02:00·기상 07:00, 서울: `2026-12-01T01:00+09:00` → 11/30 (전날), `04:29` → 11/30, `04:30` → 12/01, `2026-11-30T23:59+09:00` → 11/30.
  - 기본 일정, 서울: `2026-12-01T00:30+09:00` → 11/30, `2026-12-01T09:00+09:00` → 12/01.
  - 연말: `2027-01-01T01:00+09:00` → 2026-12-31. 월말: `2027-03-01T02:00+09:00` → 2027-02-28.
  - 시간대 변경: 같은 순간 `2026-12-01T10:00Z` → 서울 12/01, `America/Los_Angeles` 11/30.
  - `dayRange({2026,11,30}, 'Asia/Seoul', 기본)` → start `2026-11-29T18:00:00.000Z`, end `2026-11-30T18:00:00.000Z`.
  - DST: `dayRange({2026,3,8}, 'America/Los_Angeles', 기본)`의 길이 23시간이고 `dayOf(start)`·`dayOf(end - 1ms)`가 모두 3/8.
  - `addDays({2026,12,31},1)` → 2027-01-01, `compareLocalDate` 부호, `parseTimeOfDay('25:00')` throw.
- [ ] **Step 2:** `npx jest src/domain/habit/day.test.ts` → FAIL (모듈 없음)
- [ ] **Step 3: 구현.** `localDateTimeParts`는 `Intl.DateTimeFormat('en-US', { timeZone, hourCycle: 'h23', year/month/day/hour/minute numeric })`의 `formatToParts`. `dayOf` = 순간에서 경계 분을 뺀 순간의 현지 날짜. `dayRange` = 현지 (날짜, 경계 시각)을 순간으로 바꾸는 내부 함수 `zonedToInstant`(UTC로 가정 → 그 순간의 오프셋을 구해 빼기 → 오프셋 다시 확인해 한 번 보정)로 start, 다음 날로 end. `addDays`는 `Date.UTC`로 계산(인자 있는 `new Date(ms)`는 허용).
- [ ] **Step 4:** 같은 명령 → PASS
- [ ] **Step 5: Commit** `feat(domain): 기상·취침 기준 하루 경계 함수`

### Task 2: 기록 테이블 + SQLite Repository

**Files:**
- Create: `src/data/schema/habit.ts`, `src/data/records/SmokingRecordRepository.ts`, `src/data/records/SqliteSmokingRecordRepository.ts`, `src/data/records/SqliteSmokingRecordRepository.test.ts`
- Modify: `src/data/schema/index.ts`, `src/data/migrations/*` (`npm run db:generate` 후 생성된 SQL 끝에 seed INSERT 추가), `src/data/migrations.test.ts` (필요 시)

**Interfaces — Produces:**
```ts
// schema/habit.ts — 모두 ...commonColumns()
habit: key text unique not null ('smoking'), unit text not null ('count'), direction text not null ('decrease')
habitLog ('habit_log'): habitId text not null → habit.id, occurredAt, recordedAt text not null, tz text not null,
  quantity integer not null default 1, trigger text null, memo text null, deletedAt text null; index on (habit_id, occurred_at)
smokingLogDetail ('smoking_log_detail'): logId text PK → habit_log.id, type text not null ('cigarette'|'heated'|'other')
export const SMOKING_HABIT_ID = '00000000-0000-7000-8000-000000000001'; // migration seed 행
// records/SmokingRecordRepository.ts
export type SmokingType = 'cigarette' | 'heated' | 'other';
export type SmokingRecord = { id: string; occurredAt: Date; recordedAt: Date; timeZone: string;
  quantity: number; type: SmokingType; trigger: string | null; memo: string | null };
export type NewSmokingRecord = { occurredAt?: Date; quantity?: number; type?: SmokingType; timeZone: string };
export interface SmokingRecordRepository {
  add(input: NewSmokingRecord): Promise<SmokingRecord>;          // 기본: 지금(clock), 1, 'cigarette'
  listBetween(start: Date, end: Date): Promise<SmokingRecord[]>; // [start,end), 삭제 제외, occurredAt 오름차순
  softDelete(id: string): Promise<void>;                         // deleted_at·updated_at = 지금
}
// SqliteSmokingRecordRepository(db: AppDatabase, clock: Clock, ids: IdGenerator)
```

- [ ] **Step 1: 실패하는 테스트** (`createTestDatabase`, `FixedClock('2026-11-30T05:00:00Z')`, `SequentialIdGenerator('log')`):
  - 마이그레이션 후 `habit`에 `smoking` 행 1개(id = `SMOKING_HABIT_ID`).
  - `add({ timeZone: 'Asia/Seoul' })` → `{ id: 'log-1', occurredAt = recordedAt = 지금, quantity 1, type 'cigarette', trigger null, memo null }`, `habit_log`·`smoking_log_detail` 각각 1행, `created_at`=`updated_at`=지금.
  - `add({ occurredAt: 과거, ... })` → occurredAt 과거, recordedAt 지금.
  - `listBetween`: 경계 포함/제외 ([start, end)), 정렬, 소프트 삭제 제외.
  - `softDelete` 후 행은 남고 `deleted_at` 채워짐.
  - `add`가 두 테이블에 쓰는 도중 실패하면 둘 다 안 남는다 (detail 없이 log만 남지 않게, 트랜잭션).
- [ ] **Step 2:** `npx jest src/data/records` → FAIL
- [ ] **Step 3:** 스키마 작성 → `npm run db:generate` (이름 `0001_habit_log`) → 생성 SQL 끝에 `--> statement-breakpoint` 후 `INSERT INTO habit (...) VALUES ('00000000-0000-7000-8000-000000000001', '2026-11-30T00:00:00.000Z', '2026-11-30T00:00:00.000Z', 'smoking', 'count', 'decrease');` 추가. `migrations.js`가 새 파일을 import하는지 확인. Repository 구현 (`db.transaction`, 범위 조회는 UTC ISO 문자열의 `>=`/`<` — 항상 같은 24자 형식이라 순서가 시간 순서와 같다는 주석).
- [ ] **Step 4:** `npx jest src/data` → PASS
- [ ] **Step 5: Commit** `feat(data): habit·habit_log 테이블과 SmokingRecordRepository`

### Task 3: 웹 미리보기 구현 + 조립

**Files:**
- Create: `src/data/records/KeyValueSmokingRecordRepository.ts`, `.test.ts`, `src/platform/systemTimeZone.ts`
- Modify: `src/data/RepositoriesContext.ts` (`records: SmokingRecordRepository` 추가), `src/data/DataProvider.tsx`, `src/data/DataProvider.web.tsx`, `src/data/settings/SettingsRepository.ts` (`daySchedule: { wake: string; sleep: string }` "HH:MM" 키 추가), `src/data/settings/KeyValueSettingsRepository.ts` 의 `KeyValueStorage`에 `removeItem` 불필요 — 그대로.

**Interfaces — Produces:** `KeyValueSmokingRecordRepository(storage: KeyValueStorage, clock: Clock, ids: IdGenerator)` — 키 `lifecycle.records.v1`에 JSON 배열(삭제 포함, UTC ISO). 깨진 JSON은 빈 목록으로. `systemTimeZone(): string` = `Intl.DateTimeFormat().resolvedOptions().timeZone`, 없으면 `'UTC'`.

- [ ] **Step 1:** Task 2와 같은 동작 테스트(add 기본값, listBetween 범위·정렬·삭제 제외, softDelete, 깨진 JSON → `[]`) — `createMemoryStorage()` 사용.
- [ ] **Step 2:** FAIL 확인 → **Step 3:** 구현, 두 DataProvider에 `records` 주입(웹은 `UuidV7Generator(systemClock, systemRandom)`). → **Step 4:** `npx jest src/data` PASS, `npx tsc --noEmit` PASS
- [ ] **Step 5: Commit** `feat(data): 웹 미리보기용 기록 저장소와 Repository 조립`

### Task 4: Home 화면 (오늘 개수·목록·기록하기·되돌리기)

**Files:**
- Create: `src/domain/habit/onHabitLogged.ts` (+test), `src/ui/home/TodayScreen.tsx`, `src/ui/home/TodayScreen.test.tsx`, `src/ui/home/useToday.ts`
- Modify: `src/app/(tabs)/index.tsx` (→ `<TodayScreen />`)

**Interfaces:**
- Consumes: Task 1 `dayOf`·`dayRange`·`parseTimeOfDay`·`DEFAULT_DAY_SCHEDULE`, Task 2/3 `useRepositories().records`·`settings.get('daySchedule')`, `systemClock`, `systemTimeZone`.
- Produces: `onHabitLogged(event: { habitId: string; logId: string; occurredAt: Date }): void` — 지금은 아무것도 안 함(알림·보상이 W07·W11에 여기 붙는다는 주석). `TodayScreen({ clock?: Clock; timeZone?: string })`.

화면 (위→아래, 디자인 spec): 큰 제목 '오늘' + 그 아래 muted 날짜("11월 30일 월요일"); `display` 크기 숫자 `n` + 목표가 있을 땐 ` / 목표`(W10 전엔 없음 → 숫자 옆 muted "개비", 진행 막대 숨김; 진행 막대 컴포넌트는 `target` prop이 있을 때만 `bg-success`); 오늘 기록 목록(구분선, "오후 2:13" 형식 + 수량>1이면 "2개비"), 없으면 muted "기록 없음"; 맨 아래 고정 주황 버튼 '기록하기' (`bg-primary`, `text-onPrimary` 17 굵게, 높이 56). 저장 후 버튼 위에 "기록했어요 · 되돌리기"(되돌리기는 `text-primary` 버튼) 5초 표시 → 누르면 `softDelete` 후 목록에서 빠짐.

- [ ] **Step 1: 실패하는 테스트** (가짜 Repositories를 `RepositoriesContext.Provider`로 감싸고 `FixedClock`, `timeZone='Asia/Seoul'`):
  - 기록 0개 → "0", "기록 없음", 버튼 '기록하기'.
  - 버튼 탭 → `records.add`가 `{ timeZone: 'Asia/Seoul' }`로 1회 호출, 숫자 "1", "기록했어요" 표시, `onHabitLogged` 1회.
  - 두 번 연속 탭 → 2개 저장, "2".
  - 되돌리기 탭 → `softDelete(id)`, 숫자 "0". 5초(`jest.useFakeTimers`) 뒤 "기록했어요" 사라짐.
  - 경계 전 새벽 기록(전날 하루)은 오늘 개수에 안 들어감 (listBetween 인자가 `dayRange` 결과와 같은지).
  - 시계를 경계 너머로 `advance` 후 60초 tick → 다시 조회, 숫자 "0".
  - `add`가 reject → "저장하지 못했어요"(`text-danger`가 아닌 `text-muted`; 위험 동작이 아니므로), 앱 안 죽음.
  - `settings.get('daySchedule')`가 저장값 `{ wake: '07:00', sleep: '02:00' }`이면 그 일정으로 범위 계산.
- [ ] **Step 2:** `npx jest src/ui/home src/domain/habit` → FAIL
- [ ] **Step 3:** 구현. `useToday(records, settings, clock, timeZone)` → `{ day, records, add, undo, status }`; 60초 `setInterval`로 `dayOf`를 다시 계산해 바뀌면 다시 조회. 숫자 갱신은 저장 응답을 받은 뒤(낙관적 갱신 없이도 로컬이라 3초 이내).
- [ ] **Step 4:** `npm test`, `npx tsc --noEmit`, `npm run lint` → 모두 PASS
- [ ] **Step 5: Commit** `feat(home): 원탭 기록과 오늘 개수`

### Task 5: 문서

- [ ] `docs/IMPLEMENTATION_PLAN.md` W03 체크박스 표시(한 것만), 하루 경계 규칙(수면 구간 한가운데) 한 줄. `src/data/README.md`에 records 추가. Commit `docs: W03 진행 표시`

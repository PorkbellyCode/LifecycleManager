# W04 기록 목록·수정·삭제·과거 입력 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 기록 탭에서 지난 기록을 하루별로 보고(일별 개수 포함), 기록을 고치거나 지우거나 지난 시각으로 새로 넣을 수 있다.

**Architecture:** `src/domain/habit/`에 하루별 묶기·입력 검증 순수 함수, `day.ts`에 현지 날짜+시각 → 순간 변환 공개. `src/data/records/`의 `SmokingRecordRepository`에 `findById`·`update`를 더하고, 수정할 때마다 이전 값을 `habit_log_revision`에 남긴다(SQLite + 웹 localStorage 구현). `src/ui/history/`(목록)과 `src/ui/record/`(편집기) 화면이 Repository와 순수 함수를 조합하고, `src/app/record/`가 모달 라우트다.

**Tech Stack:** Expo SDK 58, Expo Router, TypeScript strict, Drizzle + expo-sqlite (테스트는 better-sqlite3), NativeWind, Jest + @testing-library/react-native. **새 패키지 없음** (날짜·시각 선택은 기본 컴포넌트로 만든다. 네이티브 피커는 웹 미리보기에서 안 돈다).

**Spec:** `docs/IMPLEMENTATION_PLAN.md` W04 절, `docs/PRD.md` H-3~H-7·A-1·A-5, `docs/superpowers/specs/2026-11-30-design-concept-design.md`, W03 계획 `docs/superpowers/plans/2026-11-30-w03-one-tap-record.md`(하루 경계 규칙).

## Global Constraints

- `src/domain/`은 순수 TS. React·Drizzle·expo-* import, `Date.now()`·`new Date()`(인자 없음)·`Math.random()` 금지 (ESLint).
- `domain/habit` 공통 코드에 "smoking/cigarette/개비" 이름 금지. 흡연 전용 값(유형, 트리거 목록, "개비")은 `content/`·`data/records`·`ui`에만.
- 트리거 목록은 콘텐츠 데이터 (IMPLEMENTATION_PLAN 7.2 "습관별 문구·선택지는 콘텐츠"): `content/habits/smoking.ts`.
- 하루 집계는 W03의 `dayOf`/`dayRange` + 사용자 일정(`daySchedule` 설정, 없으면 `DEFAULT_DAY_SCHEDULE`). 날짜를 문자열로 비교하지 않는다(`LocalDate` + `compareLocalDate`).
- 기록은 지우지 않는다: 삭제는 `deleted_at` 소프트 삭제, 수정은 이전 값을 `habit_log_revision`에 남긴다. 지운 기록은 고칠 수 없다.
- 화면은 Repository(`useRepositories`)만 쓴다. 색은 역할 토큰 className(`bg ink muted line fill primary success danger onPrimary`), 숫자는 `tabular-nums`.
- 문구는 한국어, 담백하게. 개수 많은 날도 중립색. 기록 없는 날은 `기록 없음`(muted), 실패처럼 보이지 않게. 비난·압박 문구 금지.
- 확인 명령: `npm test`, `npx tsc --noEmit`, `npm run lint` 모두 통과. 스키마 변경은 `npm run db:generate`로 마이그레이션 생성.

## 이 계획이 정한 값

- 트리거 키·이름 (순서 고정): `habit 습관`, `stress 스트레스`, `after_meal 식후`, `coffee 커피`, `work 업무`, `social 사교`, `craving 갈망`, `other 기타`. 한 기록에 하나 또는 없음.
- 유형 이름: `cigarette 궐련`, `heated 가열식`, `other 기타`.
- 수량: 정수 1~20. 메모: 최대 200자, 앞뒤 공백 제거, 빈 문자열은 `null`.
- 발생 시각은 지금보다 나중일 수 없다(1분 여유 없음: `occurredAt > now`면 거절).
- 편집기의 날짜는 **달력 날짜**(사용자가 시계에서 보는 날짜)이고, 시각은 `HH:MM` 24시간 입력. 둘을 기기 시간대로 순간으로 바꾼다. 하루 소속은 저장 후 `dayOf`가 정한다 (예: 11/30 01:30은 경계 03:00이면 11/29 하루).
- 기록 탭은 오늘 하루부터 거꾸로 **14일**을 보여주고, `더 보기`를 누를 때마다 14일씩 늘린다. 기록 없는 날도 한 줄씩 보인다.
- 새 기록 기본값: 오늘 하루에서 추가하면 지금 시각, 다른 날에서는 그 날짜 21:00 (기록 탭의 `+`는 오늘). 유형 기본 `cigarette`.

## Review Focus

1. 새벽(경계 이전)으로 시각을 고친 기록이 전날 하루로 옮겨 보인다 → Task 1 `groupByDay` 테스트, Task 5 화면 테스트.
2. 수정을 여러 번 해도 이력이 순서대로 다 남고, 지운 기록은 `update`가 거절한다 → Task 2·3 테스트.
3. 편집에서 돌아오면 기록 탭·오늘 탭 개수가 바로 새 값 (포커스 때 다시 읽기) → Task 5·6 테스트.
4. 잘못된 시각 입력(`25:00`, `9`, 빈칸, 미래 시각)에 앱이 죽지 않고 안내 문구 → Task 1·6 테스트.
5. 저장·삭제가 실패해도 편집기가 닫히지 않고 `저장하지 못했어요` → Task 6 테스트.

---

### Task 1: 하루별 묶기·입력 검증 순수 함수

**Files:**
- Modify: `src/domain/habit/day.ts` (공개 함수 추가), `src/domain/habit/day.test.ts`
- Create: `src/domain/habit/history.ts`, `src/domain/habit/history.test.ts`
- Create: `src/domain/habit/logInput.ts`, `src/domain/habit/logInput.test.ts`

**Interfaces:**
- Produces:
  - `localDateTimeToInstant(date: LocalDate, time: TimeOfDay, timeZone: string): Date` (day.ts, 기존 비공개 `zonedToInstant`를 감싼다)
  - `formatTimeOfDay(t: TimeOfDay): string` → `"07:05"` (day.ts)
  - `type DayGroup<T> = { day: LocalDate; total: number; entries: T[] }`
  - `groupByDay<T extends { occurredAt: Date; quantity: number }>(entries: T[], range: { from: LocalDate; to: LocalDate }, timeZone: string, schedule: DaySchedule): DayGroup<T>[]` — `to`부터 `from`까지 **모든** 날을 최신순으로, 각 날의 entries는 `occurredAt` 최신순, `total`은 quantity 합. 범위 밖 entries는 버린다.
  - `type LogInputError = 'timeFormat' | 'future' | 'quantity' | 'memoTooLong'`
  - `validateLogInput(input: { occurredAt: Date | null; quantity: number; memo: string }, now: Date): LogInputError[]` — `occurredAt === null`이면 `timeFormat`.
  - `normalizeMemo(memo: string): string | null`
  - 상수 `MAX_QUANTITY = 20`, `MAX_MEMO_LENGTH = 200`

- [ ] **Step 1: 실패하는 테스트 작성**
  - day.test: `localDateTimeToInstant({2026,11,30},{1,30},'Asia/Seoul')` → `2026-11-29T16:30:00.000Z`; `America/Los_Angeles` 2026-03-08 02:30(틈) → 틈 뒤 첫 순간 `2026-03-08T10:00:00.000Z`; `formatTimeOfDay({hour:7,minute:5}) === '07:05'`.
  - history.test (`Asia/Seoul`, 기본 일정 경계 03:00):
    - `groups days newest first including empty days`: from 11/28, to 11/30, 기록 없음 → 3개, `day`가 30·29·28, 모두 `total 0`, `entries []`.
    - `puts records before boundary into previous day`: `2026-11-29T17:30:00Z`(11/30 02:30) quantity 2 → 11/29 그룹 `total 2`.
    - `sorts entries newest first and sums quantity`.
    - `drops entries outside range`.
  - logInput.test: `null` 시각 → `['timeFormat']`; now+1ms → `['future']`; now와 같으면 `[]`; quantity 0, 21, 1.5 → `quantity`; 201자 메모 → `memoTooLong`(200자는 통과, 공백 제거 후 길이로 잰다); `normalizeMemo('  ')` → `null`, `normalizeMemo(' 커피 ')` → `'커피'`.

- [ ] **Step 2: 실패 확인** — `npx jest src/domain/habit` → 새 테스트 FAIL (함수 없음).
- [ ] **Step 3: 구현** — `groupByDay`는 `addDays`로 `to`→`from` 날을 만들고 `dayOf`로 각 entry의 하루를 찾아 넣는다(`compareLocalDate`로 범위 판단). 키는 `year*10000+month*100+day` 숫자.
- [ ] **Step 4: 통과 확인** — `npx jest src/domain/habit` PASS, `npm run lint` 통과.
- [ ] **Step 5: 커밋** — `feat(domain): 하루별 묶기와 기록 입력 검증`

---

### Task 2: 수정 이력 테이블 + Repository 확장 (SQLite)

**Files:**
- Modify: `src/data/schema/habit.ts`, `src/data/schema/index.ts`
- Create (생성): `src/data/migrations/0002_*.sql` + meta (`npm run db:generate`), `migrations.js` 갱신 확인
- Modify: `src/data/records/SmokingRecordRepository.ts`, `src/data/records/SqliteSmokingRecordRepository.ts`, `src/data/records/SqliteSmokingRecordRepository.test.ts`, `src/data/migrations.test.ts`(새 테이블 존재 확인)

**Interfaces:**
- Produces (interface 변경):
  ```ts
  export type NewSmokingRecord = {
    occurredAt?: Date; quantity?: number; type?: SmokingType; timeZone: string;
    trigger?: string | null; memo?: string | null;   // 추가
  };
  export type SmokingRecordPatch = {
    occurredAt?: Date; timeZone?: string; quantity?: number; type?: SmokingType;
    trigger?: string | null; memo?: string | null;
  };
  interface SmokingRecordRepository {
    add; listBetween; softDelete;              // 기존 그대로
    /** 지운 기록은 null */
    findById(id: string): Promise<SmokingRecord | null>;
    /** 바뀌기 전 값을 이력으로 남기고 고친다. 없거나 지운 기록이면 throw RecordNotFoundError */
    update(id: string, patch: SmokingRecordPatch): Promise<SmokingRecord>;
    /** 한 기록의 수정 이력, 오래된 것부터 (테스트·내보내기용) */
    listRevisions(id: string): Promise<SmokingRecordRevision[]>;
  }
  export type SmokingRecordRevision = { id: string; logId: string; revisedAt: Date; before: Omit<SmokingRecord, 'id' | 'recordedAt'> };
  export class RecordNotFoundError extends Error {}
  ```
- 테이블 `habit_log_revision`: `...commonColumns()`, `log_id text not null references habit_log(id)`, `snapshot text not null` (JSON: `{occurredAt(UTC ISO), tz, quantity, trigger, memo, detail: {type}}`), 인덱스 `(log_id, created_at)`. 습관 공통 테이블이라 흡연 전용 값은 `snapshot.detail` 안에만.

- [ ] **Step 1: 실패하는 테스트** (기존 better-sqlite3 테스트 방식):
  - `add stores trigger and memo`.
  - `findById returns record, null for unknown and soft-deleted`.
  - `update changes fields and keeps previous values as revision`: 시계를 앞당기고 update → 반환값·`listBetween`·`findById` 모두 새 값, `updated_at` 새 시각, `listRevisions` 1건, `before`가 옛 값, `revisedAt`이 수정 시각.
  - `update twice keeps two revisions in order`.
  - `update moves record between days`: occurredAt을 바꾸면 옛 범위 `listBetween`에서 빠지고 새 범위에 나온다.
  - `update rejects deleted or unknown record`: `rejects.toBeInstanceOf(RecordNotFoundError)`, 이력 0건.
  - `update with empty patch returns record without revision`: 빈 patch(또는 값이 모두 같은 patch)는 그대로 반환, 이력 0건, `updated_at` 그대로.
- [ ] **Step 2: 실패 확인** — `npx jest src/data` FAIL.
- [ ] **Step 3: 스키마 추가 → `npm run db:generate` → 구현.** update는 하나의 동기 `db.transaction` 안에서 현재 행 읽기 → 이력 insert → `habit_log` update(`updated_at`) → `smoking_log_detail` type update. 웹 미리보기 쪽은 Task 3.
- [ ] **Step 4: 통과 확인** — `npx jest src/data/records/Sqlite src/data/migrations` PASS. (`KeyValueSmokingRecordRepository`가 아직 interface를 못 맞춰 tsc가 실패하므로 Task 3까지 끝낸 뒤 tsc를 확인한다. 같은 구현자가 Task 2·3을 이어서 한다.)
- [ ] **Step 5: 커밋** — `feat(data): 기록 수정 이력과 findById·update`

---

### Task 3: 웹 미리보기 저장소 맞추기 (KeyValue) — Task 2와 같은 구현자

**Files:**
- Modify: `src/data/records/KeyValueSmokingRecordRepository.ts`, `.test.ts`

**Interfaces:**
- Consumes: Task 2의 interface 그대로.
- 이력은 별도 키 `lifecycle.recordRevisions.v1` (JSON 배열). 기존 키 `lifecycle.records.v1` 형식은 그대로 (trigger·memo 필드는 이미 있음).

- [ ] **Step 1: 실패하는 테스트** — Task 2의 테스트 이름·단언을 그대로 이 구현에 대해 작성 (메모리 저장소 `createMemoryStorage`).
- [ ] **Step 2: 실패 확인** — `npx jest src/data/records/KeyValue` FAIL.
- [ ] **Step 3: 구현.**
- [ ] **Step 4: 통과 확인** — `npx jest src/data` PASS, `npx tsc --noEmit` PASS.
- [ ] **Step 5: 커밋** — `feat(data): 웹 미리보기 저장소에도 수정 이력`

---

### Task 4: 흡연 선택지 콘텐츠 + 공용 기록 표시 함수

**Files:**
- Create: `content/habits/smoking.ts`, `content/habits/smoking.test.ts`
- Create: `src/ui/record/format.ts`, `src/ui/record/format.test.ts`
- Modify: `content/README.md` (한 줄 추가)

**Interfaces:**
- Produces:
  - `content/habits/smoking.ts`: `SMOKING_TRIGGERS: readonly { key: string; label: string }[]` (위 8개, 순서 고정), `SMOKING_TYPES: readonly { key: SmokingType; label: string }[]`, `triggerLabel(key: string | null): string | null` (모르는 키는 키 그대로), `typeLabel(type: SmokingType): string`. `SmokingType`은 `@/data/records/SmokingRecordRepository`에서 type import (import 경로가 jest·metro에서 모두 풀리는지 확인. `@/` alias가 content에서 안 되면 상대 경로).
  - `src/ui/record/format.ts`: `formatDayLabel(day: LocalDate): string` → `"11월 30일 월요일"` (TodayScreen의 `formatDay`를 여기로 옮기고 TodayScreen이 이것을 쓴다), `formatClock(at: Date, timeZone: string): string` → `"오후 2:05"` (TodayScreen `formatTime` 이동), `recordSummary(r: SmokingRecord): string` → 유형이 궐련이 아니면 유형, 트리거, 메모 첫 줄을 ` · `로 이은 것(없으면 빈 문자열).
- 테스트: 트리거 8개 키 순서, 중복 없음; `triggerLabel('coffee') === '커피'`, `triggerLabel(null) === null`; `recordSummary` 조합 3가지(유형만, 트리거+메모, 아무것도 없음).

- [ ] Step 1 실패 테스트 → Step 2 FAIL 확인 → Step 3 구현 (TodayScreen import 교체) → Step 4 `npx jest content src/ui` PASS + lint → Step 5 커밋 `feat: 흡연 트리거·유형 선택지와 기록 표시 함수`

---

### Task 5: 기록 탭 (하루별 목록)

**Files:**
- Create: `src/ui/history/useHistory.ts`, `src/ui/history/HistoryScreen.tsx`, `src/ui/history/HistoryScreen.test.tsx`
- Create: `src/ui/useDaySchedule.ts` (W03 `useToday`의 `readSchedule`를 옮겨 공유: `readDaySchedule(settings): Promise<DaySchedule>`), `useToday.ts`가 이것을 import
- Modify: `src/app/(tabs)/history.tsx`

**Interfaces:**
- Consumes: `groupByDay`, `dayOf`, `dayRange`, `addDays` (Task 1), Repository `listBetween`, `formatDayLabel`/`formatClock`/`recordSummary` (Task 4).
- Produces: `HistoryScreen({ clock?, timeZone?, onOpenRecord?: (id: string) => void, onAddRecord?: (day: LocalDate) => void })`. 라우트가 `router.push('/record/<id>')`, `router.push({ pathname: '/record/new', params: { date: 'YYYY-MM-DD' } })`로 연결 (date 파라미터는 Task 6이 파싱한다).
- `useHistory(records, settings, clock, timeZone)` → `{ groups: DayGroup<SmokingRecord>[]; status: 'loading'|'ready'|'loadFailed'; reload(): Promise<void>; showMore(): void; today: LocalDate }`. 범위: `from = addDays(today, -(days-1))`, `days` 시작 14, `showMore`마다 +14. 한 번의 `listBetween(dayRange(from).start, dayRange(today).end)`.
- 화면에 다시 들어올 때 다시 읽기: `expo-router`의 `useFocusEffect`를 HistoryScreen 안에서 쓴다. 테스트는 `jest.mock('expo-router', ...)`로 `useFocusEffect`를 `useEffect`처럼 바꾼다.

화면 (미리알림 스타일):
- 큰 제목 `기록`, 오른쪽 위 `+` 버튼(primary 색, `accessibilityLabel="지난 기록 추가"`) → `onAddRecord(today)`.
- 날짜 그룹 헤더: 왼쪽 `formatDayLabel` (오늘은 `오늘`, 어제는 `어제`), 오른쪽 `N개비` (tabular-nums, ink). 기록 없는 날: 헤더 오른쪽 비우고 아래 한 줄 `기록 없음`(muted).
- 행: 왼쪽 `formatClock`, 가운데 `recordSummary`(muted, 한 줄), 오른쪽 quantity>1이면 `N개비`. 행 전체가 버튼(`accessibilityLabel="<시각> 기록 수정"`) → `onOpenRecord(id)`.
- 그룹 헤더에도 작은 `추가`가 필요 없다(YAGNI): 과거 입력은 `+` → 편집기에서 날짜를 바꾼다.
- 맨 아래 `더 보기` (primary 텍스트 버튼). 실패 시 `불러오지 못했어요`.

- [ ] **Step 1: 실패하는 테스트** (TodayScreen.test의 가짜 Repository 방식, 시계 `2026-11-30T05:00:00Z` 서울 14:00):
  - `shows 14 days with daily totals and 기록 없음 for empty days`: 오늘 2건(합 3), 11/28 1건 → `오늘` 헤더 옆 `3개비`, `기록 없음`이 12번, 그룹 14개.
  - `puts a 02:30 record into the previous day`.
  - `더 보기 loads 14 more days` → 다시 `listBetween` 호출, start가 14일 더 이르다.
  - `tapping a row opens it` → `onOpenRecord('r1')`; `+` → `onAddRecord(today)`.
  - `reloads when focused again` (mock의 focus 콜백을 다시 부르면 바뀐 store가 보인다).
  - `uses stored daySchedule` (취침 02:00·기상 07:00 → 경계 04:30, 04:00 기록이 전날).
  - `shows 불러오지 못했어요 when loading fails`.
- [ ] Step 2 FAIL 확인 → Step 3 구현 → Step 4 `npx jest src/ui` PASS (TodayScreen 테스트 포함) + tsc + lint → Step 5 커밋 `feat(history): 하루별 기록 목록과 일별 개수`

---

### Task 6: 기록 편집기 (수정·삭제·과거 입력) + 오늘 탭 다시 읽기

**Files:**
- Create: `src/ui/record/useRecordEditor.ts`, `src/ui/record/RecordEditorScreen.tsx`, `src/ui/record/RecordEditorScreen.test.tsx`
- Create: `src/app/record/[id].tsx`, `src/app/record/new.tsx`
- Modify: `src/app/_layout.tsx` (`<Stack.Screen name="record/[id]" options={{ presentation: 'modal' }} />`, `record/new` 같게)
- Modify: `src/ui/home/TodayScreen.tsx`, `src/ui/home/useToday.ts` (`useFocusEffect`로 다시 읽기), `TodayScreen.test.tsx` (expo-router mock 추가, 포커스 테스트 1개)

**Interfaces:**
- Consumes: `findById`/`update`/`add`/`softDelete` (Task 2), `validateLogInput`/`normalizeMemo`/`localDateTimeToInstant`/`localDateTimeParts`/`formatTimeOfDay`/`parseTimeOfDay` (Task 1), `SMOKING_TRIGGERS`/`SMOKING_TYPES` (Task 4).
- Produces: `RecordEditorScreen({ mode: { kind: 'edit'; id: string } | { kind: 'new'; date?: LocalDate }, clock?, timeZone?, onDone: () => void })`. 라우트는 `onDone = router.back`. `new.tsx`는 `date` 파라미터(`YYYY-MM-DD`)를 정규식으로 `LocalDate`로 바꾸고, 형식이 틀리면 무시(오늘).

화면 (모달, 위에서 아래로):
- 상단 바: 왼쪽 `취소`(primary 텍스트) → `onDone`, 가운데 제목 `기록 수정` / `기록 추가`, 오른쪽 `저장`(primary, 굵게).
- `날짜` 행: `‹` `11월 29일 일요일` `›` (`›`는 오늘 날짜에서 비활성; `accessibilityLabel` `이전 날짜`/`다음 날짜`).
- `시각` 행: `TextInput` (`accessibilityLabel="시각"`, placeholder `14:05`, `keyboardType="numbers-and-punctuation"`). 저장 때 `parseTimeOfDay` 실패 → occurredAt null.
- `유형` 행: 3칸 세그먼트(선택된 칸 `bg-ink text-bg`, 나머지 `bg-fill text-ink`), `accessibilityRole="radio"` + `accessibilityState={{ selected }}`.
- `수량` 행: `−` 숫자 `+` (1~20에서 버튼 비활성).
- `트리거` 칩 8개 (선택 `bg-ink text-bg`, 다시 누르면 해제). 
- `메모` 여러 줄 TextInput (`accessibilityLabel="메모"`, `maxLength` 없이 검증으로 막는다), 아래 `n/200` caption.
- 수정 모드만: 맨 아래 `기록 삭제`(danger 텍스트) → 같은 자리가 `삭제할까요?` + `삭제`(danger) / `취소`로 바뀐다 (Alert 쓰지 않는다: 웹 미리보기). `삭제` → `softDelete` → `onDone`.
- 오류 문구 (caption, muted, 저장 버튼 근처): `timeFormat` → `시각을 14:05처럼 적어 주세요`, `future` → `지금보다 나중 시각은 저장할 수 없어요`, `quantity` → `수량은 1~20 사이로 적어 주세요`, `memoTooLong` → `메모는 200자까지 적을 수 있어요`. 저장 실패 → `저장하지 못했어요` (편집기 유지). 수정 모드에서 기록이 없으면(`findById` null) `기록을 찾지 못했어요` + `닫기`.
- 저장: 수정은 바뀐 필드만 patch로 `update` (아무것도 안 바뀌면 호출하지 않고 `onDone`). 시각을 바꾸면 `timeZone`도 지금 기기 시간대로 patch. 새 기록은 `add({ occurredAt, quantity, type, trigger, memo, timeZone })` 후 `onHabitLogged` 호출(W03과 같이 try/catch) → `onDone`.
- 편집 모드 초기값: 기록의 `timeZone`이 아니라 **현재 기기 시간대**로 날짜·시각을 보여준다 (저장도 같은 시간대).
- 저장 중 버튼 두 번 누름 방지 (`saving` 동안 `저장` 비활성).

- [ ] **Step 1: 실패하는 테스트** (시계 `2026-11-30T05:00:00Z` 서울 14:00, 기록 r1 = `2026-11-30T03:00:00Z`(12:00), quantity 1):
  - `loads record into fields` → 시각 `12:00`, 날짜 `11월 30일 월요일`, `궐련` selected.
  - `saves changed time, quantity, trigger, memo as one patch`: 시각 `01:30`, `+`, `커피`, 메모 `  산책 후 ` → `update('r1', { occurredAt: 2026-11-29T16:30:00Z, timeZone: TZ, quantity: 2, trigger: 'coffee', memo: '산책 후' })`, `onDone` 호출.
  - `does not call update when nothing changed`.
  - `previous date button moves the date back` → 저장 시 occurredAt 하루 앞.
  - `rejects 25:00 and future time with message`, `update` 호출 없음.
  - `delete asks once then soft deletes`.
  - `keeps editor open and shows 저장하지 못했어요 when update throws`.
  - `new mode on a past date defaults to 21:00 and adds record` (`date` 11/28 → occurredAt `2026-11-28T12:00:00Z`).
  - `new mode today defaults to now`.
  - `shows 기록을 찾지 못했어요 for missing record`.
  - TodayScreen: `reloads when focused again`.
- [ ] Step 2 FAIL 확인 → Step 3 구현 → Step 4 `npm test`, `npx tsc --noEmit`, `npm run lint` 모두 PASS → Step 5 커밋 `feat(record): 기록 수정·삭제·과거 입력`

---

### Task 7: 문서·마무리

**Files:**
- Modify: `docs/IMPLEMENTATION_PLAN.md` W04 체크박스 (필수 4개 + 여유 1개 수정 이력 `[x]`), `src/data/README.md`(이력 테이블 한 줄)

- [ ] Step 1: 문서 갱신. Step 2: `npm test`, `npx tsc --noEmit`, `npm run lint` 통과 확인. Step 3: 커밋 `문서: W04 진행 표시`

# W05 온보딩·설정·백업 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 처음 여는 사람이 원칙 안내·하루 평균 흡연량·유형·기상·취침 시간을 넣고, 설정에서 같은 값을 고치며, 전체 데이터를 JSON 파일로 내보내고 가져오고 지울 수 있다.

**Architecture:** 입력 검증은 `src/domain/habit/profileInput.ts` 순수 함수. 설정 키는 `SettingsRepository`에 추가. 백업은 `src/data/backup/`: 파일 형식(Zod 스키마 + 파싱)과 `BackupRepository`(내보내기 스냅숏·덮어쓰기 복원·전체 삭제)를 SQLite와 웹(localStorage) 두 구현으로. 파일 저장·공유·고르기는 `src/platform/backupFile.ts`(+`.web.ts`). 화면은 `src/ui/onboarding/`, `src/ui/settings/`, 공용 입력칸은 `src/ui/profile/`. 탭 레이아웃이 온보딩 완료 여부를 보고 `/onboarding`으로 보낸다.

**Tech Stack:** Expo SDK 58, Expo Router, TypeScript strict, Drizzle + expo-sqlite (테스트는 better-sqlite3), NativeWind, Jest + @testing-library/react-native. 새 패키지(이미 설치·커밋됨): `expo-file-system`, `expo-sharing`, `expo-document-picker`(모두 Expo Go 포함), `zod` 4.

**Spec:** `docs/IMPLEMENTATION_PLAN.md` W05 절, `docs/PRD.md` 5.1·6.7(S-1, S-3), `docs/superpowers/specs/2026-11-30-design-concept-design.md`, W04 계획 `docs/superpowers/plans/2026-11-30-w04-history-edit.md`.

## Global Constraints

- `src/domain/`은 순수 TS. React·Drizzle·expo-*·zod import 금지, `Date.now()`·`new Date()`·`Math.random()` 금지 (ESLint).
- `domain/habit`에 "smoking/cigarette/개비" 이름 금지. 흡연 전용 값은 `content/`·`data/records`·`data/settings`·`ui`에만.
- 화면은 Repository(`useRepositories`)와 `@/platform/*`만 쓴다. `@/data/schema` import 금지 (린트).
- 색은 역할 토큰 className만(`bg ink muted line fill primary success danger onPrimary`). 숫자는 `tabular-nums`. 미리알림 스타일: 큰 제목 하나, 얇은 구분선 목록, 강조 버튼은 화면에 하나.
- 문구는 한국어, 담백하게. 비난·압박 문구 금지. 빨강(`danger`)은 지우기·덮어쓰기에만.
- `Alert`·네이티브 피커 쓰지 않는다 (웹 미리보기에서 안 돈다). 확인은 화면 안 인라인 카드.
- 확인 명령: `npm test`, `npx tsc --noEmit`, `npm run lint` 모두 통과.

## 이 계획이 정한 값

- 설정 키 추가 (`SettingValues`):
  - `habitProfile: { usualDailyQuantity: number; type: SmokingType }`
  - `onboardingCompletedAt: string` (UTC ISO)
  - `lastExportedAt: string` (UTC ISO)
  - `SETTING_KEYS: readonly SettingKey[]` = `['devMemo','daySchedule','habitProfile','onboardingCompletedAt','lastExportedAt']`
- 하루 평균: 정수 1~60 (`MIN_USUAL_QUANTITY = 1`, `MAX_USUAL_QUANTITY = 60`). 온보딩 기본값 10, 유형 기본 `cigarette`. 기상·취침 기본 `07:00`/`23:00`.
- 기상·취침 검증: `HH:MM`(`parseTimeOfDay`가 받는 것), 둘이 같으면 거절. 그 밖의 조합(자정 넘는 취침 등)은 모두 허용.
- 백업 파일: `format: 'lifecycle-manager-backup'`, `schemaVersion: 1`, `exportedAt`, `tables`(아래). 파일 이름 `lifecycle-backup-YYYYMMDD-HHmm.json`(기기 현지 시각).
- 가져오기는 **덮어쓰기**(합치기 아님). 한 트랜잭션: 실패하면 지금 데이터 그대로.
- 전체 삭제는 설정·기록·상세·수정 이력을 지우고 `habit` 행(습관 정의)은 남긴다. 지운 뒤 `/onboarding`으로.
- `DevMemoCard`(W02 개발용)는 설정 화면에서 뺀다(파일·테스트 삭제). `devMemo` 키는 남긴다.

## 백업 파일 형식 (`src/data/backup/backupFormat.ts`)

```ts
type BackupFile = {
  format: 'lifecycle-manager-backup';
  schemaVersion: 1;
  exportedAt: string;            // UTC ISO
  tables: {
    appSettings: { id; createdAt; updatedAt; key: string; value: string /* JSON 문자열 */ }[];
    habit: { id; createdAt; updatedAt; key; unit; direction }[];
    habitLog: { id; createdAt; updatedAt; habitId; occurredAt; recordedAt; tz; quantity: number; trigger: string|null; memo: string|null; deletedAt: string|null }[];
    smokingLogDetail: { logId: string; type: 'cigarette'|'heated'|'other' }[];
    habitLogRevision: { id; createdAt; updatedAt; logId; snapshot: string /* JSON 문자열, W04 형식 */ }[];
  };
};
```

- 시각 필드는 모두 `toUtcIso` 24자 형식 정규식 `/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/` (저장소가 문자열 순서로 비교하므로 필수). `quantity`는 정수 ≥ 1. id·key는 빈 문자열 아님. 모르는 필드는 버린다(strip).
- Zod 통과 뒤 관계 검사: id 중복 없음(표마다), `habitLog.habitId ∈ habit.id`, `smokingLogDetail.logId ∈ habitLog.id`이고 각 log에 detail 정확히 하나, `habitLogRevision.logId ∈ habitLog.id`, `appSettings.key` 중복 없음, `appSettings.value`·`revision.snapshot`은 `JSON.parse` 가능, `habit`에 `SMOKING_HABIT_ID` 행 있음.
- `parseBackup(text: string): ParseResult`
  - `type ParseResult = { ok: true; backup: BackupFile } | { ok: false; reason: 'notJson' | 'notBackup' | 'newerVersion' | 'invalid' }`
  - JSON 아님 → `notJson`. 객체가 아니거나 `format`이 다름 → `notBackup`. `schemaVersion`이 정수이고 > 1 → `newerVersion`. 나머지 실패(스키마·관계) → `invalid`. 절대 throw하지 않는다.
- `serializeBackup(backup: BackupFile): string` — `JSON.stringify(backup, null, 2)`.
- `summarizeBackup(backup): { recordCount: number; exportedAt: Date }` — `deletedAt === null`인 habitLog 수.
- `backupFileName(now: Date, timeZone: string): string` — `localDateTimeParts`로 `lifecycle-backup-20261130-1405.json`.

## 문구 (그대로 쓴다)

온보딩 (단계 표시 `1 / 3` caption, muted):
1. 제목 `Lifecycle Manager` / 본문 세 줄: `흡연 습관을 스스로 줄여 가는 앱이에요.` · `감시하지 않아요. 기록은 이 기기에만 남아요.` · `의료 상담을 대신하지 않아요. 도움이 필요하면 전문가와 이야기해 주세요.` / 버튼 `시작하기`
2. 제목 `평소에 얼마나 피우나요` / 행 `하루 평균` + `−` `N개비` `+` (접근성 이름 `하루 평균 줄이기`/`하루 평균 늘리기`) / 행 `유형` + 칩(`궐련 가열식 기타`, `SMOKING_TYPES`) / caption `대략이어도 괜찮아요. 설정에서 바꿀 수 있어요.` / 버튼 `다음`, 링크 `이전`
3. 제목 `하루는 언제 시작하나요` / 행 `기상` HH:MM 입력, 행 `취침` HH:MM 입력 (접근성 이름 `기상 시각`/`취침 시각`) / caption `자정이 아니라 잠든 사이에 날짜가 바뀌어요.` / 버튼 `완료`, 링크 `이전`
- 검증 문구: `wakeFormat` `기상 시각을 07:00처럼 적어 주세요`, `sleepFormat` `취침 시각을 23:00처럼 적어 주세요`, `same` `기상과 취침 시각이 달라야 해요`
- 저장 실패: `저장하지 못했어요` (화면 유지)

설정 (`largeTitle` `설정`, 구역 머리 caption muted):
- `내 습관`: 행 `하루 평균` 값 `10개비`, 행 `유형` 값 `궐련` → 둘 다 `/settings/habit` 모달
- `하루`: 행 `기상` `07:00`, 행 `취침` `23:00` → `/settings/day` 모달
- `데이터`: 행 `내보내기`(primary 글자) 아래 caption `마지막 내보내기: 11월 30일 14:05` 또는 `아직 내보낸 적 없어요` / 행 `가져오기`(primary) / 행 `전체 데이터 삭제`(danger)
- 편집 모달: 제목 `내 습관` / `하루 시간`, 버튼 `저장`, 링크 `취소`. 저장하면 닫힌다.
- 내보내기: 실패 `내보내지 못했어요`
- 가져오기 실패: `notJson`·`notBackup`·`invalid` → `이 파일은 가져올 수 없어요. 이 앱에서 내보낸 JSON 파일인지 확인해 주세요.` / `newerVersion` → `더 새 버전의 앱에서 만든 파일이에요. 앱을 업데이트한 뒤 가져와 주세요.` / 파일 읽기 실패 → `파일을 열지 못했어요`
- 가져오기 확인 카드: `이 파일로 바꿀까요?` / `기록 N개 · 11월 30일 내보냄` / `지금 있는 기록과 설정은 모두 지워지고 파일 내용으로 바뀌어요.` / 버튼 `바꾸기`(danger), `취소`
- 가져오기 결과: `가져왔어요. 기록 N개` / 복원 실패 `가져오지 못했어요. 지금 데이터는 그대로예요.`
- 전체 삭제 1단계 카드: `기록과 설정을 모두 지워요. 되돌릴 수 없어요. 먼저 내보내기를 해 두세요.` 버튼 `계속`, `취소` / 2단계: `정말 모두 지울까요?` 버튼 `모두 지우기`(danger), `취소` / 실패 `지우지 못했어요`

## Review Focus

1. 내보내기 → 전체 삭제 → 가져오기 하면 기록·수정 이력·지운 기록·설정이 그대로 돌아온다 (SQLite와 웹 둘 다, 웹에서 내보낸 파일을 SQLite가 받아도) → Task 3 왕복 테스트.
2. 깨진 파일(JSON 아님, 다른 JSON, 필드 빠짐, 시각 형식 틀림, 없는 log를 가리키는 detail)을 가져와도 죽지 않고 지금 데이터가 그대로 → Task 2 parse 테스트, Task 3 롤백 테스트, Task 7 화면 테스트.
3. 설정에서 기상·취침을 바꾼 뒤 오늘·기록 탭으로 돌아오면 새 하루 경계로 다시 묶인다 → Task 8 테스트.
4. 온보딩을 마치기 전에 앱을 껐다 켜면 다시 온보딩, 마친 뒤엔 바로 탭 (설정 읽기 실패 시에도 앱이 막히지 않고 탭으로) → Task 5 테스트.
5. 전체 삭제는 두 번 눌러야만 지워지고, 첫 카드에서 취소하면 아무것도 안 지워진다 → Task 7 테스트.

---

### Task 1: 설정 키 + 프로필 입력 검증

**Files:**
- Modify: `src/data/settings/SettingsRepository.ts` (키 3개 + `SETTING_KEYS`)
- Modify: `src/data/settings/KeyValueSettingsRepository.ts` (`KeyValueStorage`에 `removeItem` 추가, `createMemoryStorage`도)
- Create: `src/domain/habit/profileInput.ts`, `src/domain/habit/profileInput.test.ts`
- Create: `src/ui/useHabitProfile.ts` (`readHabitProfile`), `src/ui/useHabitProfile.test.ts`

**Interfaces:**
- Produces:
  - `MIN_USUAL_QUANTITY = 1`, `MAX_USUAL_QUANTITY = 60`
  - `type ScheduleInputError = 'wakeFormat' | 'sleepFormat' | 'same'`
  - `validateScheduleInput(wake: string, sleep: string): ScheduleInputError[]`
  - `clampUsualQuantity(n: number): number` — 반올림 후 1~60으로
  - `type HabitProfile = { usualDailyQuantity: number; type: SmokingType }` (SettingsRepository.ts에서 export)
  - `DEFAULT_HABIT_PROFILE: HabitProfile = { usualDailyQuantity: 10, type: 'cigarette' }` (useHabitProfile.ts)
  - `readHabitProfile(settings: SettingsRepository): Promise<HabitProfile | null>` — 없거나 형식이 틀리거나 읽기 실패면 `null` (throw 안 함)

- [ ] **Step 1: 실패하는 테스트** — profileInput.test: `('07:00','23:00')` → `[]`; `('7:00','02:00')` → `[]`; `('25:00','23:00')` → `['wakeFormat']`; `('07:00','')` → `['sleepFormat']`; `('ab','cd')` → `['wakeFormat','sleepFormat']`; `('07:00','07:00')` → `['same']`; `('7:00','07:00')` → `['same']`(값으로 비교); `clampUsualQuantity(0) === 1`, `(61) === 60`, `(12.6) === 13`. useHabitProfile.test (KeyValueSettingsRepository + memory storage): 저장 안 됨 → `null`; `{usualDailyQuantity: 15, type:'heated'}` → 그대로; `{usualDailyQuantity: 'x'}` → `null`; `type: 'pipe'` → `null`; `get`이 reject → `null`.
- [ ] **Step 2: 실패 확인** — `npx jest src/domain/habit/profileInput src/ui/useHabitProfile` FAIL.
- [ ] **Step 3: 구현** — `validateScheduleInput`은 `parseTimeOfDay`로 각 칸을 읽고(throw → 형식 오류), 둘 다 읽히면 분이 같을 때 `same`.
- [ ] **Step 4: 통과 확인** — 같은 명령 PASS, `npx tsc --noEmit`, `npm run lint` 통과.
- [ ] **Step 5: 커밋** — `feat: 온보딩 설정 키와 입력 검증`

---

### Task 2: 백업 파일 형식 (Zod)

**Files:**
- Create: `src/data/backup/backupFormat.ts`, `src/data/backup/backupFormat.test.ts`

**Interfaces:**
- Produces: 위 "백업 파일 형식" 절의 `BackupFile`, `BACKUP_FORMAT = 'lifecycle-manager-backup'`, `BACKUP_SCHEMA_VERSION = 1`, `parseBackup`, `ParseResult`, `serializeBackup`, `summarizeBackup`, `backupFileName`. `BackupFile` 타입은 Zod 스키마에서 `z.infer`로 뽑는다.

- [ ] **Step 1: 실패하는 테스트** — 테스트 안에 `validBackup()` 만드는 함수(습관 1, 기록 2개 중 하나는 `deletedAt` 있음, detail 2, revision 1, 설정 2).
  - `parses a valid backup`: `parseBackup(serializeBackup(b))` → `{ok:true}`이고 `backup`이 `b`와 deep equal.
  - `notJson`: `'{'`, `''`. `notBackup`: `'[]'`, `'null'`, `'{"format":"other"}'`, `'42'`.
  - `newerVersion`: `schemaVersion: 2`. `invalid`: `schemaVersion: 0` 또는 `'1'`.
  - `invalid` 각각: `habitLog[0].occurredAt = '2026-11-30T10:00:00Z'`(밀리초 없음), `quantity: 0`, `quantity: 1.5`, `smokingLogDetail` 하나 빠짐, detail `logId`가 없는 log, revision `logId`가 없는 log, `habitLog` id 중복, `appSettings.value = '{'`, `habit`에서 smoking 행 빠짐, detail `type: 'pipe'`, `tables.habitLog` 빠짐.
  - `strips unknown fields`: 기록에 `extra: 1` → ok이고 결과에 `extra` 없음.
  - `summarizeBackup` → `recordCount 1`, `exportedAt`이 Date.
  - `backupFileName(new Date('2026-11-30T05:05:00.000Z'), 'Asia/Seoul') === 'lifecycle-backup-20261130-1405.json'`.
- [ ] **Step 2: 실패 확인** — `npx jest src/data/backup/backupFormat` FAIL.
- [ ] **Step 3: 구현** — Zod 4 (`import { z } from 'zod'`, 객체는 기본 strip). 관계 검사는 `superRefine` 또는 파싱 뒤 별도 함수. 처음에 `JSON.parse`를 try로 감싼다.
- [ ] **Step 4: 통과 확인** — PASS, tsc·lint 통과.
- [ ] **Step 5: 커밋** — `feat(data): 백업 파일 형식과 검증`

---

### Task 3: BackupRepository (SQLite + 웹) 와 연결

**Files:**
- Create: `src/data/backup/BackupRepository.ts` (인터페이스)
- Create: `src/data/backup/SqliteBackupRepository.ts`, `.test.ts`
- Create: `src/data/backup/KeyValueBackupRepository.ts`, `.test.ts`
- Modify: `src/data/RepositoriesContext.ts` (`backup: BackupRepository`), `src/data/DataProvider.tsx`, `src/data/DataProvider.web.tsx`, `src/data/README.md`(backup/ 한 줄)
- Modify: 기존 테스트에서 `Repositories`를 직접 만드는 곳이 있으면 `backup` 추가 (grep `RepositoriesContext.Provider`)

**Interfaces:**
- Consumes: Task 2 `BackupFile`, Task 1 `SETTING_KEYS`, `KeyValueStorage.removeItem`
- Produces:
  ```ts
  interface BackupRepository {
    /** 모든 테이블을 그대로 (지운 기록·수정 이력 포함). exportedAt = clock.now() */
    exportAll(): Promise<BackupFile>;
    /** 한 번에 지우고 backup 내용으로 바꾼다. 실패하면 아무것도 안 바뀐다. */
    restoreAll(backup: BackupFile): Promise<void>;
    /** 설정·기록·상세·수정 이력을 지운다. habit 행은 남긴다. */
    deleteAll(): Promise<void>;
  }
  ```
  - `new SqliteBackupRepository(db: AppDatabase, clock: Clock)`
  - `new KeyValueBackupRepository(storage: KeyValueStorage, clock: Clock, ids: IdGenerator)`

- [ ] **Step 1: 실패하는 테스트 (SQLite, `createTestDatabase`)**
  - `round trips everything`: Sqlite 설정·기록 Repository로 설정 2개, 기록 3개(1개 update로 이력 생김, 1개 softDelete) → `exportAll()` → `deleteAll()` → `listBetween`이 빈 배열, `settings.get('daySchedule')` undefined → `restoreAll(backup)` → 다시 `exportAll()`의 `tables`가 처음과 deep equal, `listRevisions`가 같다.
  - `restore replaces existing data`: 기록 A가 있는 DB에 기록 B만 든 backup 복원 → A 없음, B 있음.
  - `restore failure keeps current data`: `tables`를 손으로 바꿔 FK가 깨진 backup(detail의 logId 없음, parse를 거치지 않고 직접) → `restoreAll` reject, 기존 기록·설정 그대로.
  - `deleteAll keeps habit rows`: 지운 뒤 `add` 기록이 성공(FK 통과), `exportAll().tables.habit` 길이 1.
  - `restores 500 records` (삽입을 100행씩 나눠도 다 들어간다).
- [ ] **Step 2: 실패 하는 테스트 (KeyValue, memory storage)** — 같은 왕복·덮어쓰기·deleteAll을 KeyValue 설정·기록 Repository로. 추가로 `sqlite export restores into key-value`: SQLite에서 만든 backup을 KeyValue에 `restoreAll` → KeyValue 기록 Repository `listBetween`·`findById`·`listRevisions`가 SQLite와 같고, `settings.get`도 같다. 그리고 반대 방향 하나(KeyValue export → SQLite restore → `listBetween` 같음).
- [ ] **Step 3: 실패 확인** — `npx jest src/data/backup` FAIL.
- [ ] **Step 4: 구현**
  - SQLite: `db.transaction` 동기 콜백 하나에서 삭제 순서 revision → detail → log → (복원일 때만 habit) → settings, 삽입 순서 habit → log → detail → revision → settings, 100행씩. 복원 뒤 smoking habit 행이 없으면 넣지 않는다(검증이 보장). 내보내기는 각 표 `select().all()`을 `id`(detail은 `logId`) 오름차순.
  - KeyValue: 기록 키 `lifecycle.records.v1`·`lifecycle.recordRevisions.v1`의 저장 모양(KeyValueSmokingRecordRepository의 `StoredRecord`·`StoredRevision`)과 표 행을 서로 바꾼다. 저장 모양 타입은 그 파일에서 export해 같이 쓴다. 설정은 `SETTING_KEYS`를 돌며 `lifecycle.settings.<key>` ↔ 행(`id`는 내보낼 때 `ids.next()`, `createdAt=updatedAt=stored.updatedAt`, `value`는 `JSON.stringify(stored.value)`); 모르는 키 행은 복원할 때 무시. `habit` 표는 내보낼 때 W03 고정 행 하나(`SMOKING_HABIT_ID`, `createdAt/updatedAt '2026-11-30T00:00:00.000Z'`, `key 'smoking'`, `unit 'count'`, `direction 'decrease'`), 복원할 때 무시. 복원은 새 값을 모두 만든 뒤 마지막에 쓴다(중간 실패 시 안 바뀜). revision snapshot ↔ `before`는 SQLite `update`가 쓰는 snapshot 모양 그대로.
  - DataProvider 두 곳에 `backup` 추가.
- [ ] **Step 5: 통과 확인** — `npx jest src/data` PASS, tsc·lint.
- [ ] **Step 6: 커밋** — `feat(data): 전체 데이터 내보내기·복원·삭제 저장소`

---

### Task 4: 파일 저장·공유·고르기 어댑터

**Files:**
- Create: `src/platform/backupFile.ts` (네이티브), `src/platform/backupFile.web.ts`, `src/platform/backupFile.test.ts`
- Modify: `src/platform/README.md` (한 줄)

**Interfaces:**
- Produces:
  - `shareBackupFile(fileName: string, json: string): Promise<void>` — 네이티브: `new File(Paths.cache, fileName)`에 쓰고(`create({ overwrite: true })` 후 `write(json)`) `Sharing.shareAsync(file.uri, { mimeType: 'application/json', UTI: 'public.json', dialogTitle: '백업 파일 저장' })`. 공유를 못 쓰면(`isAvailableAsync() === false`) throw. 웹: `Blob` + `<a download>` 클릭.
  - `pickBackupFile(): Promise<string | null>` — 고른 파일의 텍스트, 취소면 `null`. 네이티브: `getDocumentAsync({ type: ['application/json', 'public.json', '*/*'], copyToCacheDirectory: true, multiple: false })` → `new File(asset.uri).text()`. 웹: 숨긴 `<input type="file" accept="application/json,.json">`를 만들어 클릭, `file.text()`; 창을 닫아 고르지 않으면 `null`(`cancel` 이벤트).
  - 실제 API 이름은 `node_modules/expo-file-system/build/*.d.ts`, `expo-sharing`, `expo-document-picker`의 d.ts로 확인한다.

- [ ] **Step 1: 실패하는 테스트** (네이티브 파일만, `jest.mock('expo-file-system')`·`'expo-sharing'`·`'expo-document-picker'`): `shareBackupFile` → 파일에 json을 쓰고 `shareAsync`가 그 uri·`mimeType 'application/json'`으로 불린다; 공유 불가 → reject; `pickBackupFile` 취소(`{canceled:true}`) → `null`; 고름 → 파일 텍스트.
- [ ] **Step 2: 실패 확인** — `npx jest src/platform/backupFile` FAIL.
- [ ] **Step 3: 구현** (웹 파일은 테스트 없이 tsc·lint만).
- [ ] **Step 4: 통과 확인** — PASS, tsc·lint.
- [ ] **Step 5: 커밋** — `feat(platform): 백업 파일 공유와 고르기`

---

### Task 5: 공용 입력칸 + 온보딩 3단계 + 진입 막기

**Files:**
- Create: `src/ui/profile/HabitProfileFields.tsx`, `src/ui/profile/DayScheduleFields.tsx` (값·onChange만 받는 제어 컴포넌트)
- Create: `src/ui/onboarding/OnboardingScreen.tsx`, `.test.tsx`
- Create: `src/ui/onboarding/useOnboardingStatus.ts`, `.test.tsx`
- Create: `src/app/onboarding.tsx`
- Modify: `src/app/_layout.tsx` (`<Stack.Screen name="onboarding" options={{ gestureEnabled: false }} />`), `src/app/(tabs)/_layout.tsx` (게이트)

**Interfaces:**
- Consumes: Task 1 `validateScheduleInput`, `clampUsualQuantity`, `HabitProfile`, `DEFAULT_HABIT_PROFILE`, `SMOKING_TYPES`
- Produces:
  - `HabitProfileFields({ value: HabitProfile; onChange(v: HabitProfile): void })` — 하루 평균 −/+ (1·60에서 버튼 비활성), 유형 칩(선택된 칩 `bg-primary text-onPrimary`, 나머지 `bg-fill text-ink`, `accessibilityState.selected`).
  - `DayScheduleFields({ wake: string; sleep: string; onChange(v: { wake: string; sleep: string }): void; errors: ScheduleInputError[] })` — HH:MM TextInput 두 개(`keyboardType="numbers-and-punctuation"`, `maxLength 5`), 오류 문구는 `accessibilityRole="alert"` danger 글자.
  - `OnboardingScreen({ clock?: Clock; onDone(): void })` — 완료 시 `habitProfile`, `daySchedule {wake, sleep}`(`formatTimeOfDay(parseTimeOfDay(x))`로 정규화, 예 `7:00`→`07:00`), `onboardingCompletedAt = toUtcIso(clock.now())` 순으로 저장 후 `onDone`. 저장 중 `완료` 비활성(연타 방지). 실패 시 `저장하지 못했어요`, 화면 유지.
  - `useOnboardingStatus(settings): 'loading' | 'needed' | 'done'` — `onboardingCompletedAt`이 있으면 `done`, 없으면 `needed`, **읽기 실패면 `done`**(앱을 막지 않는다).
  - 탭 게이트: `loading`이면 `null`(빈 화면), `needed`면 `<Redirect href="/onboarding" />`, `done`이면 기존 `<Tabs>`. 라우트 `onboarding.tsx`는 `onDone={() => router.replace('/')}`.

- [ ] **Step 1: 실패하는 테스트**
  - OnboardingScreen (KeyValue 설정 Repository + memory storage를 `RepositoriesContext.Provider`로, 고정 clock):
    - `shows principles first`: `감시하지 않아요. 기록은 이 기기에만 남아요.`·`의료 상담을 대신하지 않아요. …` 보임, `1 / 3`.
    - `saves profile and schedule`: `시작하기` → `하루 평균 늘리기` 2번 → `12개비` 보임 → `가열식` → `다음` → 기상 `6:30`, 취침 `01:00` → `완료` → `settings.get('habitProfile').value` = `{usualDailyQuantity: 12, type:'heated'}`, `daySchedule` = `{wake:'06:30', sleep:'01:00'}`, `onboardingCompletedAt` = clock 시각 ISO, `onDone` 1번.
    - `shows errors and does not save`: 3단계에서 기상 `25:00` → `완료` → `기상 시각을 07:00처럼 적어 주세요`, 기상·취침 같게 → `기상과 취침 시각이 달라야 해요`, `onDone` 안 불림, `onboardingCompletedAt` 없음.
    - `back keeps values`: 2단계에서 값 바꾸고 `다음` → `이전` → 값 그대로.
    - `decrease disabled at 1`.
    - `save failure stays`: `set`이 reject하는 settings → `저장하지 못했어요`, `onDone` 안 불림.
  - useOnboardingStatus: 없음 → `needed`; 있음 → `done`; `get` reject → `done`.
- [ ] **Step 2: 실패 확인** — `npx jest src/ui/onboarding` FAIL.
- [ ] **Step 3: 구현**
- [ ] **Step 4: 통과 확인** — `npx jest src/ui` PASS, tsc·lint.
- [ ] **Step 5: 커밋** — `feat(onboarding): 원칙 안내와 흡연량·하루 시간 입력`

---

### Task 6: 설정 화면 + 값 고치기 모달

**Files:**
- Create: `src/ui/settings/SettingsScreen.tsx`, `.test.tsx`
- Create: `src/ui/settings/useSettingsSummary.ts` (habitProfile·daySchedule·lastExportedAt 읽기, 포커스 때 다시 읽기)
- Create: `src/ui/settings/HabitProfileEditor.tsx`, `src/ui/settings/DayScheduleEditor.tsx`, `src/ui/settings/editors.test.tsx`
- Create: `src/app/settings/habit.tsx`, `src/app/settings/day.tsx` (모달, `_layout.tsx`에 `presentation: 'modal'` 등록)
- Modify: `src/app/(tabs)/settings.tsx` → `<SettingsScreen />`
- Delete: `src/ui/settings/DevMemoCard.tsx`, `DevMemoCard.test.tsx`

**Interfaces:**
- Consumes: Task 5 `HabitProfileFields`, `DayScheduleFields`; Task 1 `readHabitProfile`, `DEFAULT_HABIT_PROFILE`; `readDaySchedule`, `formatTimeOfDay`
- Produces:
  - `SettingsScreen({ clock?: Clock; timeZone?: string; dataSection?: ReactNode })` — 데이터 구역은 Task 7이 `<BackupSection />`로 채운다. 이 task에서는 자리만.
  - `HabitProfileEditor({ onDone(): void })`, `DayScheduleEditor({ onDone(): void })` — 저장된 값(없으면 기본값)으로 시작, `저장` 성공 시 `onDone`, `취소`는 저장 없이 `onDone`. DayScheduleEditor는 `validateScheduleInput` 오류면 저장 안 함, 정규화 저장.
  - 프로필이 저장 안 됐으면 설정 화면 값은 `DEFAULT_HABIT_PROFILE`이 아니라 `—`로 보인다(일정은 기본 `07:00`/`23:00` 그대로 보임: 실제로 쓰이는 값이므로).
  - 마지막 내보내기 표시 `M월 D일 HH:mm`(ko-KR, 24시간, 기기 시간대) 또는 `아직 내보낸 적 없어요`.

- [ ] **Step 1: 실패하는 테스트**
  - SettingsScreen: 저장된 `{15,'heated'}`·`{wake:'06:00',sleep:'00:30'}` → `15개비`, `가열식`, `06:00`, `00:30` 보임; 아무것도 없으면 `—`·`07:00`·`23:00`·`아직 내보낸 적 없어요`; `하루 평균` 행 누르면 `router.push('/settings/habit')`, `기상` 행 → `/settings/day` (expo-router mock, W04 테스트 방식).
  - editors: HabitProfileEditor 저장 → 설정 바뀜·`onDone`; 취소 → 안 바뀜; DayScheduleEditor `23:00`/`23:00` → 오류 문구, 저장 안 됨.
- [ ] **Step 2: 실패 확인** — `npx jest src/ui/settings` FAIL.
- [ ] **Step 3: 구현**
- [ ] **Step 4: 통과 확인** — `npx jest src/ui` PASS, tsc·lint.
- [ ] **Step 5: 커밋** — `feat(settings): 습관·하루 시간 설정과 수정`

---

### Task 7: 데이터 구역 (내보내기·가져오기·전체 삭제)

**Files:**
- Create: `src/ui/settings/useBackup.ts`, `src/ui/settings/BackupSection.tsx`, `src/ui/settings/BackupSection.test.tsx`
- Modify: `src/app/(tabs)/settings.tsx` (`dataSection={<BackupSection onDeletedAll={() => router.replace('/onboarding')} />}`)

**Interfaces:**
- Consumes: Task 2 `parseBackup`, `serializeBackup`, `summarizeBackup`, `backupFileName`; Task 3 `repositories.backup`; Task 4 `shareBackupFile`, `pickBackupFile`
- Produces:
  - `BackupSection({ clock?, timeZone?, files?: { share: typeof shareBackupFile; pick: typeof pickBackupFile }, onDeletedAll(): void, onChanged?(): void })` — `files` 기본값은 platform 함수 (테스트는 가짜를 넣는다). `onChanged`는 내보내기·가져오기 뒤 설정 요약 다시 읽기용(SettingsScreen이 넘긴다).
  - 내보내기: `exportAll` → `share(backupFileName(now, tz), serializeBackup(b))` → 성공하면 `settings.set('lastExportedAt', toUtcIso(now))`.
  - 가져오기: `pick()` → `null`이면 아무것도 안 함 → `parseBackup` → 실패 문구 or 확인 카드 → `바꾸기` → `restoreAll` → 복원한 설정에 `onboardingCompletedAt`이 없으면 지금 시각으로 넣는다 → `가져왔어요. 기록 N개`.
  - 전체 삭제: 2단계 카드 → `deleteAll` → `onDeletedAll()`.
  - 진행 중에는 데이터 구역 버튼 모두 비활성 (연타 방지).

- [ ] **Step 1: 실패하는 테스트** (KeyValue 저장소 3개 + memory storage, 가짜 files):
  - `exports and remembers date`: `내보내기` → share가 `lifecycle-backup-…json`과 `parseBackup`이 ok인 텍스트로 불림, 이후 `마지막 내보내기: …` 보임.
  - `export failure`: share reject → `내보내지 못했어요`, `lastExportedAt` 없음.
  - `import replaces data after confirm`: 다른 저장소에서 만든 기록 2개 backup → `가져오기` → `이 파일로 바꿀까요?`, `기록 2개 · 11월 30일 내보냄` → `바꾸기` → 기록 Repository에 그 2개, `가져왔어요. 기록 2개`.
  - `cancel import keeps data`: 확인 카드에서 `취소` → 기존 기록 그대로.
  - `rejects broken file`: pick이 `'hello'` → `이 파일은 가져올 수 없어요. …`, 기존 데이터 그대로; `schemaVersion 2` → `더 새 버전의 앱에서…`; pick reject → `파일을 열지 못했어요`.
  - `picker cancel does nothing`: `null` → 카드·문구 없음.
  - `delete needs two confirmations`: `전체 데이터 삭제` → 1단계 문구 → `취소` → 데이터 그대로; 다시 → `계속` → `정말 모두 지울까요?` → `모두 지우기` → 기록 없음·`onDeletedAll` 1번.
- [ ] **Step 2: 실패 확인** — `npx jest src/ui/settings/BackupSection` FAIL.
- [ ] **Step 3: 구현**
- [ ] **Step 4: 통과 확인** — `npx jest src/ui` PASS, tsc·lint.
- [ ] **Step 5: 커밋** — `feat(settings): 데이터 내보내기·가져오기·전체 삭제`

---

### Task 8: 오늘·기록 탭이 새 설정을 따름 + 기록 탭 날짜 넘김

**Files:**
- Modify: `src/ui/home/useToday.ts`, `src/ui/home/TodayScreen.test.tsx`
- Modify: `src/ui/history/useHistory.ts`, `src/ui/history/HistoryScreen.test.tsx`
- Modify: `src/ui/record/useRecordEditor.ts` (+ 테스트)

**Interfaces:**
- Consumes: Task 1 `readHabitProfile`

- [ ] **Step 1: 실패하는 테스트**
  - Today: 처음 `daySchedule` 기본, 기록 하나(현지 02:30, 기본 경계 03:00이면 어제) → 화면 0개 → 설정을 `{wake:'05:00', sleep:'23:00'}`(경계 02:00)로 바꾸고 포커스 다시 → 1개 (W04 테스트의 useFocusEffect mock 방식).
  - Today: `habitProfile.type = 'heated'`이면 `기록하기`가 `type 'heated'`로 저장 (프로필 없으면 `cigarette`).
  - History: 같은 경계 변경 후 포커스 → 그 기록이 다른 하루 머리 아래로. 그리고 `jest.useFakeTimers`로 clock을 다음 하루로 넘기고 60초 지남 → 맨 위 하루가 새 날.
  - 새 기록 편집기 기본 유형이 프로필 유형.
- [ ] **Step 2: 실패 확인** — `npx jest src/ui/home src/ui/history src/ui/record` FAIL.
- [ ] **Step 3: 구현** — useToday: 포커스 때 `readDaySchedule`·`readHabitProfile`을 다시 읽어 ref에 넣고 `syncDay` → reload. `add`는 `type: profileRef.current?.type`. useHistory: 첫 포커스 이후 포커스마다 `reload`, `setInterval(60_000)`으로 하루가 바뀌었을 때만 reload(useToday와 같은 방식). useRecordEditor 새 기록: 프로필 유형.
- [ ] **Step 4: 통과 확인** — `npm test` 전체 PASS, tsc·lint.
- [ ] **Step 5: 커밋** — `feat: 오늘·기록 탭이 바뀐 하루 시간·유형을 따름`

---

### Task 9: 문서

**Files:**
- Modify: `docs/IMPLEMENTATION_PLAN.md` W05 체크박스(필수 5개 + 여유 1개) `[x]`, 실기기 확인 남은 것 한 줄
- Modify: `docs/PRD.md` 5.1 끝에 "1부 구현: 1~3단계 + 관찰 안내 없이 Home. 4단계(알림)는 W07" 한 줄

- [ ] **Step 1:** 고치고 `npm test && npx tsc --noEmit && npm run lint` 통과.
- [ ] **Step 2: 커밋** — `문서: W05 진행 표시`

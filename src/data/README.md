# src/data

Drizzle 스키마, 마이그레이션, Repository. 화면에서 SQL·Drizzle을 직접 쓰지 않고 반드시 여기 Repository를 통한다 (ESLint가 `src/app`, `src/ui`에서 막는다).

```
schema/        테이블 정의. common.ts의 commonColumns()를 모든 테이블에 쓴다
migrations/    drizzle-kit이 만든 마이그레이션 (손으로 고치지 않는다. 예외: 0001 끝의 smoking 습관 기본 행 INSERT)
settings/      SettingsRepository 인터페이스 + SQLite 구현 + 웹 미리보기용 구현
records/       SmokingRecordRepository (기록 추가·기간 조회·찾기·수정·소프트 삭제. 수정 전 값은 habit_log_revision에 남는다) + SQLite 구현 + 웹 미리보기용 구현
backup/        BackupRepository (전체 내보내기·덮어쓰기 복원·전체 삭제) + 백업 파일 형식(Zod) + SQLite·웹 구현
testing/       Jest 전용: Node 인메모리 SQLite(better-sqlite3)에 마이그레이션 적용
DataProvider   앱 시작 시 DB 열기 → 마이그레이션 적용 → Repository 내려주기
```

## 공통 컬럼 규칙

- `id`: 문자열 UUID v7 (`IdGenerator`로 만든다). 자동 증가 숫자 금지.
- `created_at`, `updated_at`: UTC ISO 8601 문자열 (`toUtcIso`).
- 사용자 시간대가 필요한 행(기록 등)은 `tz` 컬럼(IANA 이름)을 따로 둔다.
- 지우지 않는다. 기록은 `deleted_at`, 계획은 Revision으로 이력을 남긴다.

## 스키마를 바꿀 때

> 기기에서도 `PRAGMA foreign_keys = ON`이다. drizzle-kit이 부모 테이블(`habit`, `habit_log`)을 다시 만드는 마이그레이션을 만들면 트랜잭션 안이라 FK를 끌 수 없어 실패한다. 테스트가 먼저 잡으니, 그때는 마이그레이션을 손으로 나눈다.

1. `schema/`를 고친다.
2. `npm run db:generate` → `migrations/`에 새 파일이 생긴다.
3. 앱을 다시 열면 DataProvider가 새 마이그레이션을 적용한다. 테스트도 같은 파일을 쓴다.

## 웹 미리보기

expo-sqlite 웹 버전은 wasm과 특수 서버 헤더(COOP/COEP)가 필요해 미리보기 페이지에서는 돌지 않는다.
그래서 `DataProvider.web.tsx`가 SQLite 대신 브라우저 localStorage 구현을 끼운다. 화면 코드는 같다.

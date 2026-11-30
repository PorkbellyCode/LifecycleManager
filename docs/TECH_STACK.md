# Lifecycle Manager 기술 스택 선정

> 문서 버전: 0.4 (초안) · 작성일: 2026-11-26 · 0.4 (2026-11-30): 앱 이름 Deloader → Lifecycle Manager · 0.3: iPhone + 무료 Apple ID 빌드 경로, 하루 목표 달성 시 알 1개, 버튼 합성 반영 · 0.2: 캐릭터를 진화체 포함 약 30개(기본 10종 × 3단계)로 축소, 성급별 이름·이미지 변화 반영
> 근거: `docs/PRD.md` v0.5 (Local-first, MVP 백엔드 없음, 거래 없음, 캐릭터 진화체 포함 약 30개 도감, 합성식 성급, 로컬 알림)
> 표기: **[결정 필요]** 는 주니가 정해야 하는 항목, **[추측]** 은 검증 전 가정.

---

## 1. 결론 요약

기획 초안의 스택(React Native + Expo, TypeScript, expo-sqlite, expo-notifications, Zod, Zustand, Reanimated, Jest)은 **그대로 채택해도 된다.** 다만 아래 4가지를 보강한다.

1. **Drizzle ORM** 을 expo-sqlite 위에 얹어 스키마·마이그레이션·타입을 한곳에서 관리한다.
2. **date-fns + @date-fns/tz** 로 시간 계산을 통일한다 (PRD 8장 "시간 처리 정확성").
3. 알림은 **"가까운 미래만 예약하고 자주 재계산"** 하는 롤링 방식으로 설계한다 (iOS 대기 알림 64개 제한).
4. iPhone + 무료 Apple ID 기준으로, 화면 개발은 **Expo Go**, 실제 매일 쓰는 앱은 **Mac에서 Xcode로 직접 빌드(무료 개인 팀 서명, 7일마다 재설치)** 한다 (8장).

| 영역 | 선택 | 비고 |
|---|---|---|
| 프레임워크 | **Expo SDK 58** (React Native 0.88, New Architecture) | 2026-10-15 정식 출시 |
| 라우팅 | **Expo Router** | 파일 기반, 5개 화면 + 온보딩 |
| 언어 | **TypeScript** (strict) | |
| 로컬 DB | **expo-sqlite + Drizzle ORM** | drizzle-kit로 마이그레이션 생성 |
| 검증 | **Zod** | 캐릭터 카탈로그, 설정, 내보내기/가져오기 파일 |
| 상태 | **Zustand** (UI·세션 상태만) | 영속 데이터의 원본은 SQLite |
| 시간 | **date-fns v4 + @date-fns/tz** | 순수 도메인 로직에서 사용 |
| 알림 | **expo-notifications** (로컬 전용) | 롤링 예약 |
| 백그라운드 재계산 | **expo-background-task** | 보조 수단, 앱 실행 시 재계산이 기본 |
| 이미지 | **expo-image** | `tintColor`로 미수집 실루엣 처리 |
| 애니메이션 | **Reanimated 4** (+ 필요 시 Lottie) | 뽑기·합성 연출 |
| 스타일/UI | **NativeWind** (권장안 유지) | 9장 참고 |
| 테스트 | **Jest (jest-expo) + React Native Testing Library** | 도메인은 순수 TS 단위 테스트 |
| 빌드 | **Mac 로컬 빌드** (`npx expo run:ios --device`, 무료 Apple ID) | 유료 개발자 계정 없이는 EAS의 iOS 기기 빌드를 쓸 수 없음 |
| 코드 품질 | ESLint + Prettier, TypeScript `--noEmit` | |
| 백엔드 | **없음** | |

---

## 2. 초안 스택 검증

| 초안 항목 | 판단 | 이유 |
|---|---|---|
| React Native + Expo | ✅ 유지 | iOS+Android 단일 코드, TypeScript로 바이브코딩하기 가장 자료가 많다. 백엔드 없는 앱이라 Expo 관리형 워크플로로 충분하다. |
| Expo Router | ✅ 유지 | 화면 5개 + 온보딩 분기 정도는 파일 기반 라우팅이 가장 간단하다. SDK 58에서 내비게이션 코어가 개편되어 예전 React Navigation 직접 import 예제는 맞지 않을 수 있으니 공식 문서 기준으로 작성한다. |
| TypeScript | ✅ 유지 | PRD의 "도메인 로직은 순수 TypeScript" 원칙과 맞는다. |
| expo-sqlite | ✅ 유지 + Drizzle 보강 | 기록·계획 Revision·Ledger·캐릭터 보유는 관계형 데이터라 SQLite가 맞다. 손으로 SQL 마이그레이션을 관리하는 대신 Drizzle로 타입 안전한 쿼리와 마이그레이션 파일을 얻는다. Drizzle의 `useLiveQuery`로 DB 변경이 화면에 바로 반영된다. (SDK 58에서 libSQL 동기화 기능이 제거됐지만, 우리는 동기화를 쓰지 않으므로 영향 없음.) |
| expo-notifications | ✅ 유지 + 설계 주의 | 로컬 예약 알림, 알림 액션 버튼(미루기 등), 권한 상태 조회 모두 지원. 단 iOS는 앱당 대기 알림이 64개로 제한되므로 며칠치를 한꺼번에 예약하면 안 된다 (5장). SDK 58부터 포그라운드 알림이 기본 표시로 바뀌었다. |
| Zod | ✅ 유지 | 범위를 좁힌다: 앱 경계(캐릭터 카탈로그 데이터, 설정값, 데이터 내보내기/가져오기 JSON)에서만 검증. 도메인 내부는 TS 타입으로 충분하다. |
| Zustand | ✅ 유지, 역할 한정 | 영속 데이터를 Zustand에 복제하면 DB와 어긋나기 쉽다. 온보딩 진행, 모달, 뽑기 연출 상태 같은 휘발성 UI 상태만 담는다. |
| Reanimated | ✅ 유지 | Reanimated 4는 New Architecture 전용이며 SDK 58은 New Architecture가 기본이라 문제없다. 뽑기 카드 뒤집기·합성 연출에 사용. |
| Jest + RNTL | ✅ 유지 | `jest-expo` 프리셋으로 바로 동작. 성급 합성·감축 곡선·알림 시각 계산 같은 핵심 로직은 순수 함수 단위 테스트로 커버한다. |
| NativeWind vs Paper | ⚠️ 결정 필요 | 9장. |

**초안에 없던 추가 항목:** Drizzle ORM, date-fns(+tz), expo-image, expo-background-task, Mac 로컬 빌드 절차.

---

## 3. 대안 비교 (프레임워크)

| 후보 | 장점 | 단점 | 판단 |
|---|---|---|---|
| **React Native + Expo** | TS 하나로 양 플랫폼, 바이브코딩 자료·AI 학습 데이터가 가장 많음, OTA 업데이트 가능 | 네이티브 대비 약간 무거움 | **채택** |
| Flutter | 애니메이션·UI 일관성 좋음, drift/flutter_local_notifications 등 성숙 | Dart를 새로 익혀야 함, 기존 기획(TS 도메인 설계)과 어긋남 | 보류 |
| 네이티브 (Swift + Kotlin) | 알림·위젯 등 OS 기능 최고 | 코드를 두 번 작성, 토이 프로젝트에 과함 | 제외 |
| Kotlin Multiplatform | 로직 공유 + 네이티브 UI | UI는 결국 두 벌 또는 Compose MP, 학습비용 큼 | 제외 |

**로컬 DB 대안**

| 후보 | 판단 |
|---|---|
| expo-sqlite + Drizzle | **채택.** 관계형, 마이그레이션, 타입 안전 |
| expo-sqlite 직접 SQL | 가능하지만 마이그레이션·타입을 손으로 관리해야 함 |
| WatermelonDB | 대규모 동기화용 설계, 우리 규모엔 과함 |
| MMKV / AsyncStorage | 키-값 저장소. 설정·플래그 정도에만 적합, 기록·Ledger엔 부적합 |

---

## 4. 아키텍처와 폴더 구조 (안)

PRD 9장의 "Presentation / Domain / Data" 분리를 그대로 따른다.

```
app/                    # Expo Router 화면 (Presentation)
  (onboarding)/
  (tabs)/home.tsx, history.tsx, character.tsx, plan.tsx, settings.tsx
src/
  domain/               # 순수 TypeScript. React·DB·OS API import 금지
    habit/              # 기록 규칙, 일 경계 계산
    plan/               # 기준량, 감축 곡선, Stage/Revision
    reward/             # XP·Coin, Ledger 규칙, 중복 지급 방지
    character/          # 뽑기, 합성, 3성 이후 Coin 교환
    notification/       # "언제 보낼지" 계산 (예약 자체는 하지 않음)
    shared/             # Clock, Random 인터페이스, 시간 유틸
  data/                 # Drizzle 스키마, 마이그레이션, Repository
  platform/             # expo-notifications, background-task 어댑터
  ui/                   # 공용 컴포넌트, 디자인 토큰
assets/characters/      # 캐릭터 이미지
content/characters.json # 캐릭터 카탈로그 (Zod로 검증)
```

**핵심 규칙**
- 도메인 함수는 `Clock`(현재 시각)과 `Random`(난수)을 주입받는다. 테스트에서 시각과 뽑기 결과를 고정할 수 있게 하기 위해서다.
- 기록 저장 같은 이벤트는 "DB 트랜잭션 → 도메인 이벤트(`SmokingRecorded` 등) → 알림 재계산·보상 판단" 순서로 흐른다. 별도 이벤트 버스 라이브러리 없이 단순 함수 호출로 시작한다.

---

## 5. 로컬 알림 설계 포인트

- **롤링 예약:** 앞으로 24시간(또는 다음 N개) 분량만 예약하고, 아래 시점마다 전부 취소 후 재계산한다: 기록 저장, 계획·설정·활동 시간 변경, 앱 실행/포그라운드 복귀, 시간대 변경, 권한 변경 (PRD N-6). iOS 64개 제한을 자연스럽게 피한다.
- **보조 재계산:** `expo-background-task`로 OS가 허락할 때 재계산한다. 실행 시점이 보장되지 않으므로 보조 수단으로만 쓴다.
- **알림 액션:** "조금 미루기", "욕구 관찰하기" 등은 notification category(액션 버튼)로 구현하고, 응답을 기록으로 남긴다.
- **시간 규칙:** 기상·취침 사이에만, 자정 이후 취침도 처리, 일일 상한 적용. 이 계산은 `domain/notification`의 순수 함수로 두고 테스트로 검증한다.
- **실기기 검증 필수:** 알림은 시뮬레이터와 실제 기기 동작이 다르다. Phase 2 완료 기준대로 실기기에서 확인한다.

---

## 6. 캐릭터 도감 · 합성식 성급 구현

**캐릭터 구조: 종(Species) × 진화 단계(Form)**

주니 결정(2026-11-26): 성급이 오를 때마다 이름과 이미지가 조금씩 바뀌는 **진화체**로 만들고, 진화체를 포함해 **총 약 30개**로 줄인다. 여기서는 **기본 10종 × 3단계(1성·2성·3성) = 30개** 로 해석했다 **[추측: 종 수는 확인 필요]**.

| 개념 | 설명 | 예 |
|---|---|---|
| 종 (species) | 뽑기·합성의 단위. 같은 종끼리만 합성 | `ashling` |
| 진화체 (form) | 성급별 모습. 이름·이미지·설명이 각각 따로 있음 | 1성 "재똥이" → 2성 "재돌이" → 3성 "재왕" **[예시 이름은 임의]** |

**카탈로그 (정적 데이터)**
- `content/characters.json`에 종 10개를 두고, 각 종 아래에 `forms` 3개(star 1~3: 이름, 이미지 키, 설명)를 둔다. 희귀도는 종 단위로 둔다. 앱 시작 시 Zod로 "종마다 정확히 3단계" 같은 규칙을 검증한다. 캐릭터 추가는 앱 업데이트로 한다 (서버 없음).
- **실루엣:** 별도 실루엣 이미지를 만들지 않는다. 배경이 투명한 PNG를 `expo-image`의 `tintColor`로 단색 처리하면 실루엣이 된다. 아트는 진화체 30장만 그리면 된다.
- **도감 표시:** 진화체 30칸. 한 번이라도 도달한 단계는 이미지와 이름, 아직 도달하지 못한 단계는 실루엣으로 보여준다. 진행률은 "도달한 진화체 수(예: 17/30)"와 "3성 달성 종 수(예: 2/10)"로 표시한다 **[추측]**.

**획득 방식: 하루 목표 달성 시 알 1개** (2026-11-26 결정)
- 그날 흡연량이 그날의 일일 목표 이하이면 알 1개를 받고, 알을 깨면 캐릭터(종) 1개가 1성으로 나온다. 하루 최대 1개.
- 하루가 끝나야 목표 달성 여부가 확정되므로, **"하루"가 끝난 뒤 (취침 시각 이후 또는 다음 날 앱을 처음 열 때) 어제 결과를 판정**해 알을 준다. 판정은 `domain/reward`의 순수 함수로 두고, `source_event_id = "daily-egg:<날짜>"` 로 같은 날 알이 두 번 나오지 않게 한다.
- 앱을 며칠 안 열었다면 열었을 때 밀린 날들을 한꺼번에 판정한다. 알 지급 조건은 **"그날 참여함" + "흡연량 ≤ 일일 목표"** 둘 다다 (2026-11-26 결정).
- **참여로 인정하는 행동** (하나라도 있으면 참여):
  1. 흡연 기록 남기기
  2. 개입 알림에서 "조금 미루기"·"욕구 관찰하기"·"다른 활동 시도" 등 **안 피우는 쪽을 선택**한 응답
  3. **"오늘은 안 피웠어요" 체크인** (0개비 체크인). Home 버튼과 취침 전 알림 액션으로 제공 **[추측: 노출 위치]**
  4. 알림 없이 앱을 열어 **"지금은 참기"** 선택 **[추측: PRD v0.9 6.5와 맞춤]**
- 즉 담배를 안 피우기로 선택한 것도 참여다. 아무 행동도 없는 날만 "기록 없음"으로 보고 알을 주지 않는다. 0개비로 계산돼 목표를 달성해 보이더라도 마찬가지다.
- 판정 함수는 `isEggEarned(day) = hasParticipation(day) && smokedCount(day) <= dailyTarget(day)` 형태의 순수 함수로 둔다.
- 알 깨기 연출(탭해서 금이 가고 부화)은 Reanimated로 만든다. 알은 바로 깨지 않고 보관했다가 원할 때 깰 수 있게 `egg` 테이블에 쌓아둔다 **[추측]**.
- PRD v0.9 6.5에 알 획득 규칙과 같은 참여 정의가 반영되어 이전의 충돌은 해소됐다. 실패한 날 보상이 없다는 점이 압박이 되지 않도록, 알은 "못 받은 날"을 강조하지 않고 받은 날만 보여주는 UX를 권장한다.

**성급 규칙** (PRD v0.5 + 2026-11-26 결정)
- 뽑기는 항상 종 단위로 나오고, 처음 얻으면 1성 진화체다.
- 같은 종 1성 3개 → 2성 1개, 2성 3개 → 3성 1개. 단계마다 같은 성급 3개가 필요하므로 3성 하나에 1성 9개가 든다.
- 3성을 달성한 종을 또 뽑으면 재화(Coin)로 교환한다.

**보유 데이터 (SQLite)**

```
character_inventory (species_id, star, count)   -- 종별·성급별 개수
character_form_unlock (species_id, star, first_reached_at)  -- 도감용: 한 번이라도 도달한 진화체
egg                  (id, earned_for_date, source_event_id UNIQUE, hatched_at NULL)
intervention_response (id, notification_id, choice, responded_at)   -- 미루기·관찰 등 선택
daily_checkin        (local_date PRIMARY KEY, kind['NO_SMOKE'], created_at)  -- 0개비 체크인
character_acquisition (id, species_id, source, source_event_id, acquired_at)
character_synthesis  (id, species_id, from_star, to_star, created_at)
reward_ledger        (id, kind[XP|COIN], amount, source, source_event_id UNIQUE, created_at)
```

- 합성은 사용자가 **합성 버튼**을 눌러 실행한다 (2026-11-26 결정). 같은 성급이 3개 모이면 버튼과 배지를 띄운다.
- 합성은 하나의 DB 트랜잭션: `from_star` 개수 −3, `to_star` 개수 +1, 합성 이력 1건, 처음 도달한 단계면 `character_form_unlock` 1건. 합성 직후 새 이름·이미지로 바뀌는 진화 연출을 Reanimated로 보여준다.
- 대표 캐릭터는 종을 지정하고, 그 종의 보유 최고 성급 진화체를 Home에 표시한다 **[추측]**.
- `form_unlock`을 따로 두는 이유: 합성하면 1성 개수가 0이 될 수 있지만, 도감에서는 1성 진화체를 계속 "수집함"으로 보여줘야 하기 때문이다.
- 3성 보유 종을 또 뽑으면 교환 대상(또는 즉시 Coin 지급)으로 처리하고 `reward_ledger`에 남긴다. `source_event_id` UNIQUE로 중복 지급을 막는다 (PRD R-3).
- 뽑기는 `domain/character`의 순수 함수: `draw(catalog, inventory, random) → speciesId`. 희귀도 가중치·미보유 보정(천장)도 여기서 처리하고, 시드를 고정한 테스트로 확률을 검증한다.
- **수치 감각:** 운이 완벽해도 10종 × 9개 = **최소 90개의 알**이 있어야 전 종 3성(도감 30/30)이 된다. 하루 1개이므로 **목표를 달성한 날이 최소 90일**(약 3개월) 필요하고, 무작위라 실제로는 더 걸린다. 미보유 종이 나올 확률을 높이는 보정(천장)을 넣으면 체감 기간을 줄일 수 있다. 3성 이후 중복의 Coin 교환은 후반에야 발생한다.

---

## 7. 테스트 전략

| 층 | 도구 | 대상 |
|---|---|---|
| 도메인 단위 | Jest | 감축 곡선, 일 경계·자정 처리, 알림 시각 계산, 합성·교환, Ledger 중복 방지, 뽑기 확률(시드 고정) |
| 데이터 | Jest + 인메모리 SQLite (W02에 확인함: better-sqlite3 인메모리 DB에 실제 마이그레이션 폴더를 적용, `src/data/testing/createTestDatabase.ts`) | 마이그레이션, Repository, 합성 트랜잭션 |
| 화면 | React Native Testing Library | 원탭 기록, 도감 실루엣 표시 등 핵심 흐름 |
| E2E | (P2) Maestro | MVP 이후 필요하면 |
| 실기기 | 수동 체크리스트 | 알림 전달, 권한, 백그라운드 복귀 |

- 웹 미리보기는 SQLite 대신 localStorage 기반 SettingsRepository를 쓴다 (`DataProvider.web.tsx`). expo-sqlite 웹 버전은 wasm 파일과 COOP/COEP 서버 헤더가 필요해 미리보기에서 돌지 않기 때문이다.

---

## 8. 개발 환경 · 빌드 (iPhone + MacBook Air M5, 유료 개발자 계정 없음)

주니 결정(2026-11-26): 주력 폰은 iPhone, MacBook Air M5 보유, 유료 Apple 개발자 계정(연 $99)은 등록하지 않는다.

**공통**
- Node.js 22.13+ 또는 24 LTS (SDK 58 요구사항), Xcode 최신판, 패키지 매니저는 npm.

**두 가지 실행 방식**

| | Expo Go | 로컬 빌드 (무료 Apple ID) |
|---|---|---|
| 용도 | 화면·로직 개발할 때 빠른 확인 | 실제로 매일 쓰는 앱 |
| 설치 | App Store에서 Expo Go 설치, QR 스캔 | iPhone을 Mac에 연결하고 `npx expo run:ios --device --configuration Release` |
| Mac 필요 | **항상** (Mac의 개발 서버가 켜져 있고 같은 Wi‑Fi여야 함) | 설치할 때만. 이후엔 Mac 없이 혼자 동작 |
| 유효 기간 | 제한 없음 | **설치 후 7일**. 지나면 앱이 열리지 않아 다시 설치해야 함 |
| 로컬 알림 | 동작 | 동작 |
| 백그라운드 작업 | 제한적 **[추측: Expo Go에서 iOS 백그라운드 작업은 신뢰하기 어려움]** | 동작 (OS가 허락할 때만) |

**무료 Apple ID(개인 팀) 제약과 영향**
- **7일 만료:** 일주일마다 iPhone을 Mac에 연결해 같은 명령으로 다시 설치한다. 같은 번들 ID로 덮어 설치하면 **SQLite 데이터는 그대로 남는다.** 대신 **앱을 삭제하면 기록이 모두 사라지므로** 만료돼도 지우지 말고 다시 설치한다. 그래서 데이터 내보내기(S-3)를 P1에서 앞당겨 MVP 초기에 넣는 것을 권장한다.
- **만료 알림:** 설치일을 앱에 저장해 두고, 6일째에 "재설치할 때가 됐어요" 로컬 알림을 띄운다 **[추측: 편의 기능 제안]**.
- **로컬 알림은 문제없음:** 로컬 알림에는 별도 권한(entitlement)이 필요 없다. 무료 계정으로 안 되는 건 **원격 푸시(APNs)** 인데, Lifecycle Manager 1부는 서버가 없어 원격 푸시를 쓰지 않는다.
- **그 밖의 제약:** 기기당 무료 서명 앱 3개, 주당 앱 ID 10개 제한. iCloud·App Groups·위젯 공유 같은 기능은 쓸 수 없다. 우리 MVP 범위에는 영향이 없다.
- **EAS Build·TestFlight 불가:** iOS 기기용 클라우드 빌드와 TestFlight 배포에는 유료 계정이 필요하다. 모든 iOS 빌드는 Mac에서 직접 한다. Apple Silicon(M5)이라 빌드 속도는 충분하다.
- **Expo Go 버전:** Expo Go는 최신 SDK 하나만 지원한다. 프로젝트 SDK와 Expo Go 버전이 맞지 않으면 열리지 않으므로, 프로젝트 생성 시점의 Expo Go 버전에 맞춘다.
- **스토어 배포:** 유료 계정이 없으므로 App Store 공개 배포는 하지 않는다 (PRD 11장 10번 "개인 사용"으로 정리).

**권장 개발 흐름**
1. 평소: `npx expo start` → iPhone Expo Go로 화면 개발.
2. 알림·백그라운드 복귀 검증과 일상 사용: 로컬 빌드로 설치 (Phase 2 완료 기준인 "실기기 알림 검증"도 이걸로).
3. 매주 1회: iPhone을 Mac에 연결해 재설치.

---

## 9. 결정 현황

**결정됨 (2026-11-26)**
- 합성 방식: **버튼을 눌러 연출을 보는 방식.**
- 캐릭터 획득: **하루 목표를 달성하면 알 1개**, 하루 최대 1개.
- 알 조건: **참여 + 목표 이하.** 참여 = 흡연 기록, 알림에서 안 피우는 선택(미루기·관찰 등), "오늘은 안 피웠어요" 체크인 중 하나. 아무 행동도 없는 날은 알 없음.
- 기기·빌드: **iPhone + MacBook Air M5, 유료 개발자 계정 없음** → Expo Go + 로컬 빌드(7일 재설치).

**결정됨 (2026-11-30)**
- UI/스타일 라이브러리: **NativeWind.** 이유: 역할 색 토큰과 라이트/다크 전환을 className으로 다루기 쉽다. Paper는 Material 느낌이라 미리알림 스타일과 맞지 않는다.

**남은 항목**
1. **캐릭터 수** — "총 30개"를 기본 10종 × 3단계로 해석했다 (확인 대기).

### UI 토큰
디자인 컨셉(미리알림 스타일)의 원칙은 `docs/superpowers/specs/2026-11-30-design-concept-design.md` 에 있다. 색은 색 이름이 아니라 역할 이름으로 둔다.

| 이름 | 라이트 | 다크 | 쓰임 |
|---|---|---|---|
| `bg` | #FFFFFF | #000000 | 화면 바탕 |
| `ink` | #000000 | #FFFFFF | 기본 글자 |
| `muted` | #8A8A8E | #8D8D93 | 보조 글자, 비활성 탭 |
| `line` | #E3E3E6 | #2C2C2E | 구분선 |
| `fill` | #F2F2F4 | #1C1C1E | 입력칸·빈 칸 바탕 |
| `primary` | #FF6A00 | #FF6A00 | 강조 1 (주황): 기록 버튼, 선택된 탭, 링크 |
| `success` | #5E5CE6 | #5E5CE6 | 강조 2 (보라): 목표 안, 진행 막대 |
| `danger` | #FF3B30 | #FF453A | 지우기 같은 위험한 동작만 |
| `onPrimary` | #FFFFFF | #FFFFFF | 강조색 위 글자 |

글자 크기: `caption` 13, `body` 17, `title` 22, `largeTitle` 34, `display` 56.

구조: `src/ui/tokens.js`가 값의 원본이다. `tailwind.config.js`의 addBase 플러그인이 여기서 라이트/다크 CSS 변수를 만들고, Tailwind 색(`bg-bg text-ink`)이 그 변수를 가리킨다. 다크 모드는 시스템 설정을 따른다. JS로 색이 필요한 곳(탭 바 등)은 `useThemeColors()`(`src/ui/useThemeColors.ts`)를 쓴다.

---

## 10. 참고

- Expo SDK 58 변경 사항: https://expo.dev/changelog/sdk-58
- Expo SDK 버전 목록: https://expo.dev/sdk

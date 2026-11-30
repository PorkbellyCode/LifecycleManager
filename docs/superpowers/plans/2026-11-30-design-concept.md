# 디자인 컨셉(미리알림 스타일) 적용 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** W01 크림·핑크 토큰을 흑백 + 주황·보라 역할 토큰(라이트/다크)으로 바꾸고, 지금 있는 화면과 문서를 새 디자인 원칙에 맞춘다.

**Architecture:** 색은 `src/ui/tokens.js` 한곳에 라이트/다크 두 벌로 둔다. NativeWind className은 CSS 변수(`var(--color-*)`)를 가리키는 역할 이름(`bg-bg`, `text-ink`, `bg-primary`)을 쓰고, 변수 값은 tokens.js에서 만들어 `prefers-color-scheme`으로 바뀐다. JS로 색을 넘겨야 하는 곳(탭 바, ActivityIndicator, placeholderTextColor)은 `useThemeColors()` 훅을 쓴다.

**Tech Stack:** Expo SDK 58, NativeWind 4.2 + Tailwind 3.4, Jest(jest-expo) + RNTL.

**Spec:** `docs/superpowers/specs/2026-11-30-design-concept-design.md`

## Global Constraints

- 색 이름은 역할 이름만: `bg ink muted line fill primary success danger onPrimary`. 값은 spec 표 그대로 (primary #FF6A00, success #5E5CE6, danger 라이트 #FF3B30 / 다크 #FF453A 등).
- 글자 크기: `caption 13, body 17, title 22, largeTitle 34, display 56`.
- 옛 토큰(`cream pink lime sky card`)과 그 className은 코드 어디에도 남지 않는다.
- 카드·그림자·굵은 테두리·이모지 장식 없음. 구분선은 `line` 색 1px(hairline).
- 화면 문구는 한국어, 담백하게. 헬스장 말투 없음.
- `src/domain/`은 건드리지 않는다.
- 완료 전 `npm test`, `npx tsc --noEmit`, `npm run lint` 모두 통과.

## Review Focus

1. 다크 모드에서 글자가 안 보이는 곳 (흰 바탕 하드코딩, `text-black` 등) → 모든 화면이 토큰만 쓰는지 Task 2 테스트·grep으로 확인.
2. tokens.js와 CSS 변수 값이 어긋남 → Task 1에서 변수를 tokens.js로부터 생성해 한 소스로 유지.
3. 주황 버튼 위 흰 글자 가독성 → `onPrimary` + 굵게 17px (DevMemoCard 저장 버튼).
4. 탭 바가 다크 모드에서 흰 채로 남음 → 탭 바 색은 `useThemeColors()`로.
5. 웹 미리보기(react-native-web)에서 CSS 변수가 안 먹음 → Task 2 끝에 웹 export로 라이트/다크 스크린샷 확인.

---

### Task 1: 역할 토큰 + 라이트/다크 전환

**Files:**
- Modify: `src/ui/tokens.js`, `src/ui/tokens.d.ts`, `tailwind.config.js`, `src/ui/global.css`, `app.json`, `src/app/_layout.tsx`
- Create: `src/ui/useThemeColors.ts`, `src/ui/useThemeColors.test.ts`, `src/ui/tokens.test.ts`

**Interfaces:**
- Produces:
  - `tokens.js`: `module.exports = { palette, fontSize }`, `palette: { light: ThemeColors, dark: ThemeColors }`
  - `tokens.d.ts`: `export type ColorName = 'bg'|'ink'|'muted'|'line'|'fill'|'primary'|'success'|'danger'|'onPrimary'; export type ThemeColors = Record<ColorName, string>; export declare const palette: { light: ThemeColors; dark: ThemeColors }; export declare const fontSize: { caption: number; body: number; title: number; largeTitle: number; display: number };`
  - `useThemeColors(): ThemeColors` in `src/ui/useThemeColors.ts` — `useColorScheme()`(react-native)이 `'dark'`면 `palette.dark`, 그 밖(`'light'`, `null`, `undefined`)은 `palette.light`.
  - Tailwind 색: 각 `ColorName` → `var(--color-<name>)` (예: `bg-primary`, `text-ink`, `border-line`). onPrimary는 `--color-onPrimary`.

- [ ] **Step 1: 실패하는 테스트 작성**

`src/ui/tokens.test.ts`:
- `palette.light`와 `palette.dark`의 키가 같고 정확히 9개 역할 이름이다.
- spec 값 고정: `light.bg '#FFFFFF'`, `dark.bg '#000000'`, `light.ink '#000000'`, `light.primary '#FF6A00'`, `light.success '#5E5CE6'`, `dark.danger '#FF453A'`.
- `fontSize`가 `{ caption: 13, body: 17, title: 22, largeTitle: 34, display: 56 }`.
- 옛 이름 `cream`, `pink`가 어떤 팔레트에도 없다.

`src/ui/useThemeColors.test.ts`: `jest.spyOn(ReactNative, 'useColorScheme')`(또는 `jest.mock`)으로 `'dark'` → `palette.dark`, `'light'` → `palette.light`, `null` → `palette.light`. `renderHook` 사용.

- [ ] **Step 2: 실패 확인** — `npx jest src/ui/tokens.test.ts src/ui/useThemeColors.test.ts` → FAIL.

- [ ] **Step 3: 구현**
- `tokens.js`: spec 표 값으로 `palette`, `fontSize`. 파일 위 주석은 "미리알림 스타일: 흑백 + 강조 2색(주황=누를 수 있는 것, 보라=잘 되고 있는 것). 이름은 역할로." 로 바꾼다.
- 변수는 한 소스로: `tailwind.config.js`의 `plugins`에 `addBase`로 `':root'`에 light 변수, `'@media (prefers-color-scheme: dark)': { ':root': dark 변수 }`를 tokens.js에서 생성. NativeWind가 이 base를 iOS·웹에서 반영하지 않으면(Step 5에서 확인) 대신 `global.css`에 같은 변수를 쓰고, `tokens.test.ts`에 global.css를 읽어 tokens.js 값과 일치하는지 보는 테스트를 추가한다.
- `fontSize`는 지금처럼 px 문자열로 Tailwind에 넘긴다.
- `app.json`: `userInterfaceStyle` → `"automatic"`, `android.adaptiveIcon.backgroundColor` → `"#FFFFFF"`.
- `src/app/_layout.tsx`: `<StatusBar style="auto" />`.

- [ ] **Step 4: 테스트 통과 확인** — 같은 명령 → PASS. (옛 토큰을 쓰는 화면 때문에 tsc는 Task 2까지 실패해도 된다. 이 task에서는 jest 대상 두 파일만 확인.)

- [ ] **Step 5: 커밋**
```bash
git add src/ui/tokens.js src/ui/tokens.d.ts src/ui/tokens.test.ts src/ui/useThemeColors.ts src/ui/useThemeColors.test.ts tailwind.config.js src/ui/global.css app.json src/app/_layout.tsx
git commit -m "디자인: 역할 색 토큰(흑백+주황·보라)과 라이트/다크 전환"
```

---

### Task 2: 지금 있는 화면을 새 원칙으로

**Files:**
- Modify: `src/app/(tabs)/_layout.tsx`, `src/ui/PlaceholderScreen.tsx`, `src/ui/PlaceholderScreen.test.tsx`, `src/ui/DataStatusScreen.tsx`, `src/ui/DataStatusScreen.test.tsx`, `src/ui/settings/DevMemoCard.tsx`, `src/ui/settings/DevMemoCard.test.tsx`, `src/app/(tabs)/{index,history,character,plan,settings}.tsx`

**Interfaces:**
- Consumes: `useThemeColors(): ThemeColors`, Tailwind 역할 색 (Task 1).
- Produces: `PlaceholderScreen({ title, subtitle, upcoming, children })` — `emoji` prop 삭제.

- [ ] **Step 1: 실패하는 테스트 작성/수정**
- `PlaceholderScreen.test.tsx`: `emoji` prop 없이 렌더. 제목·항목이 보인다는 기존 테스트 유지. 추가: `screen.queryByText('아직 빈 화면이에요')`가 없다 (이모지 카드 제거).
- `DataStatusScreen.test.tsx`: 기존 동작 테스트 유지 (문구 "데이터를 열지 못했어요" 그대로).
- `DevMemoCard.test.tsx`: 기존 동작 유지. 저장 버튼 접근성 이름 "저장하기" 그대로.

- [ ] **Step 2: 실패 확인** — `npx jest src/ui` → PlaceholderScreen 테스트 FAIL.

- [ ] **Step 3: 구현**
- 탭 바: `useThemeColors()`로 `tabBarActiveTintColor: primary`, `tabBarInactiveTintColor: muted`, `tabBarStyle: { backgroundColor: bg, borderTopColor: line, borderTopWidth: StyleSheet.hairlineWidth }`, 라벨 굵기 기본(700 제거). 아이콘은 Ionicons outline 이름(`home-outline` 등), 선택된 탭만 채운 이름.
- `PlaceholderScreen`: `bg-bg`. 큰 제목 `text-largeTitle font-bold text-ink`, 부제 `text-body text-muted`. "곧 들어올 것" 소제목은 `text-caption font-semibold text-muted`(대문자·자간 없이). 항목은 카드 대신 위아래 `border-line` hairline 구분선 목록, 점 없음.
- `DataStatusScreen`: `bg-bg`, 제목 `text-title font-bold text-ink`, 스피너 색 `useThemeColors().muted`.
- `DevMemoCard`: 점선 카드 대신 위 구분선 + 소제목("개발용 · 저장 테스트", `text-caption text-muted`). 입력칸 `bg-fill rounded-xl px-4 py-3 text-body text-ink`(테두리 없음), placeholder 색 `muted`. 버튼 `bg-primary rounded-xl py-3`, 글자 `text-body font-bold text-onPrimary`. 오류 문구 `text-danger`. 문구는 담백하게: "메모를 저장하고 앱을 완전히 껐다 켜 보세요. 값이 남아 있으면 저장이 잘 되는 거예요."
- 탭 화면 5개: `emoji` prop 삭제. 제목은 한국어 탭 이름과 맞춘다(`오늘`, `기록`, `캐릭터`, `계획`, `설정`). 부제도 담백하게 (예: 홈 "오늘 기록", 캐릭터 "모은 캐릭터").
- 끝에 grep으로 확인: `grep -rnE "cream|pink|lime|sky|bg-card|text-card|border-\[3px\]|shadow|emoji" src` → 결과 없음.

- [ ] **Step 4: 전체 확인** — `npm test`, `npx tsc --noEmit`, `npm run lint` 모두 통과.

- [ ] **Step 5: 웹 미리보기로 라이트/다크 확인**
`EXPO_OFFLINE=1 npx expo export --platform web`(app.json에 임시 `["expo-router",{"asyncRoutes":false}]` 필요하면 넣고 커밋 전 되돌림) 후 dist를 정적 서버로 띄우고 Playwright 390x844에서 `colorScheme: 'light'`·`'dark'` 두 번 스크린샷. 다크에서 바탕이 검정, 글자가 흰색, 탭 바도 검정이어야 한다. 안 되면 Task 1의 대체 방식(global.css 변수)으로 바꾼다.

- [ ] **Step 6: 커밋**
```bash
git add src
git commit -m "디자인: 탭 바·빈 화면·DB 상태·개발용 메모 카드를 미리알림 스타일로"
```

---

### Task 3: 문서 반영

**Files:**
- Modify: `docs/PRD.md`, `docs/TECH_STACK.md`, `docs/IMPLEMENTATION_PLAN.md`, `CLAUDE.md`

- [ ] **Step 1: PRD**
- 맨 위 제목의 "키치한" → "담백한"으로 바꾸지 말고, 제목을 `# PRD — Lifecycle Manager (라이프사이클 매니저): 흡연 습관 감축 모바일 앱`으로. 버전 줄에 `0.11 (2026-11-30): 디자인 컨셉 = 미리알림 스타일, 흑백 + 주황·보라, 담백한 말투` 추가.
- 1장 "키치한 모바일 동반자" → "조용하고 깔끔한 모바일 동반자".
- "키치한 톤" 단락을 "**톤 (v0.11 결정):** 미리알림처럼 담백하게. 헬스 테마 말투는 쓰지 않는다." 로 바꾸고, Deloader 후보 표는 "이름 변경 이력(참고)"으로만 남긴다.
- 화면 구성 절 바로 뒤에 "디자인 원칙" 절 추가: spec의 디자인 원칙 6개, 색 역할 요약(주황=누를 수 있는 것, 보라=잘 되고 있는 것, 빨강=위험한 동작), 다크 모드는 시스템 설정을 따름, 캐릭터 연출은 기본 기능 이후. spec 파일 경로 링크.
- 미결정 목록의 "키치한 톤앤매너의 구체적 비주얼·문구 가이드" 항목은 "결정됨(v0.11)"으로 옮긴다. "UI 라이브러리 선택" 항목도 NativeWind로 결정됨.

- [ ] **Step 2: TECH_STACK**
- 9장 1번(UI/스타일 라이브러리) 이유를 "역할 색 토큰과 라이트/다크 전환을 className으로 다루기 쉽다. Paper는 Material 느낌이라 미리알림 스타일과 맞지 않는다."로. 결정 상태 ⚠️ → 결정됨.
- UI 토큰 절(없으면 9장 아래 새 절) 추가: spec 색 표, 글자 크기, "CSS 변수 + useThemeColors" 구조 2~3줄.

- [ ] **Step 3: IMPLEMENTATION_PLAN**
- W03 할 일에 한 줄: "Home은 spec(`docs/superpowers/specs/2026-11-30-design-concept-design.md`)대로: 큰 제목 '오늘', 큰 숫자 `n / 목표`, 보라 진행 막대, 오늘 기록 목록, 주황 '기록하기' 버튼 하나."
- W15 제목과 표의 이름 "통계 + 키치한 톤 다듬기" → "통계 + 디자인 다듬기". 목표 문장 → "내 패턴이 보이고, 앱 전체가 미리알림 스타일 원칙에 맞게 정리된다." 할 일의 헬스 테마 문구 줄 → "문구 통일: 담백한 말투, 비난 없는 문구. 다크 모드 전 화면 점검."
- W14 연출 항목 근처에 "연출도 담백하게: 짧고 조용한 애니메이션, 화면을 가리는 효과 없음 **[추측]**" 한 줄.

- [ ] **Step 4: CLAUDE.md 스타일 절**
"색·글자 크기는 `src/ui/tokens.js` 역할 토큰(`bg ink muted line fill primary success danger onPrimary`)을 쓴다. 색 값을 화면에 직접 쓰지 않는다. JS로 색이 필요하면 `useThemeColors()`. 디자인 원칙은 `docs/superpowers/specs/2026-11-30-design-concept-design.md`." 로 바꾸고 첫 줄 "키치한 흡연 습관 감축 앱" → "흡연 습관 감축 앱".

- [ ] **Step 5: 확인·커밋** — `grep -n "키치" docs/*.md CLAUDE.md`로 남은 곳이 이력 설명뿐인지 확인. `npm run lint` 통과.
```bash
git add docs CLAUDE.md
git commit -m "문서: 디자인 컨셉(미리알림 스타일) 결정 반영"
```

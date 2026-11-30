# Lifecycle Manager

흡연량을 조금씩 줄이도록 돕는 키치한 개인용 iPhone 앱. Expo SDK 58 + Expo Router + TypeScript.

## 실행

```bash
npm install
npx expo start        # iPhone Expo Go로 QR 스캔 (Mac과 같은 Wi-Fi)
npx expo start --web  # 브라우저에서 미리보기
```

필요: Node.js 22.13+ 또는 24 LTS, iPhone에 Expo Go (SDK 58).

## 확인

```bash
npm test
npx tsc --noEmit
npm run lint
```

## 문서

- [PRD](docs/PRD.md)
- [기술 스택](docs/TECH_STACK.md)
- [구현 계획 (주말 단위)](docs/IMPLEMENTATION_PLAN.md)
- AI 작업 규칙: [CLAUDE.md](CLAUDE.md)

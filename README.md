# vueditor

Vue 3와 Tailwind CSS 4로 만든 멀티언어 코드 실행 플레이그라운드입니다.

## 기술 스택

- 프론트엔드: Vue 3, Vite, Tailwind CSS 4, Monaco Editor, Lucide Vue Next
- 백엔드: Node.js, Fastify, in-memory 큐/저장소
- 실행 엔진: Docker 샌드박스 + 언어별 러너 이미지

## 지원 언어

- JavaScript
- TypeScript
- Python
- C
- C++
- Java

## 로컬 개발 실행

1. 의존성 설치

```bash
pnpm install
```

2. 러너 이미지 빌드

```powershell
./apps/runner/build-images.ps1
```

3. API + Web 서버 실행

```bash
pnpm dev
```

- 웹: `http://localhost:5173`
- API: `http://localhost:3000/api/v1`

## 단일 서버 배포

단일 서버 배포 절차는 `infra/README.md`를 참고하세요.

## 문서

설계/계획 문서 목록은 `docs/README.md`를 참고하세요.

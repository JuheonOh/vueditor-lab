# Vue 3 + Tailwind CSS 4 멀티언어 코드 실행 사이트 구축 계획 (포트폴리오용)

## 요약

- 목표: 사용자가 언어별로 코드를 작성하고 실행 결과를 확인하며, 임시 공유 링크(24시간)를 만들 수 있는 웹 서비스 구축
- 프론트엔드: Vue 3, Vite, Tailwind CSS 4, Monaco Editor, Lucide Vue Next
- 백엔드: Node.js + Fastify, Docker 기반 샌드박스, 비동기 잡 + 폴링
- 저장: 메모리 저장소(24시간 TTL), 단일 서버 인스턴스 전제
- 디자인: 한국어 우선, 터미널 레트로 톤, 모바일 핵심 기능 완전 지원

## 확정된 제품 범위

- 지원 언어: JavaScript, TypeScript, Python, C, C++, Java
- 실행 입력: 코드 + stdin
- 결과 표시: stdout, stderr, exit code, 컴파일 로그(상세)
- 계정: 없음
- 저장: 비로그인 임시 공유 링크(24시간), 서버 메모리 저장
- 배포: 로컬 서버 1대 공개 배포
- 제한 정책: 실행 시간 10초, 메모리 256MB, 네트워크 차단
- 남용 방지: 없음(MVP 기준)

## 아키텍처

- 단일 저장소 모노레포 구조
- `apps/web`: Vue 3 프론트엔드
- `apps/api`: Fastify API + in-memory job queue + snippet/run store
- `apps/runner`: 언어별 Docker 실행 스크립트/어댑터
- `docker/`: 언어별 런타임 이미지 정의
- `infra/`: 로컬 서버 배포용 Docker Compose, reverse proxy 예시 설정

### 실행 흐름

1. 클라이언트가 실행 요청 전송
2. API가 유효성 검사 후 `runId` 발급, 상태 `queued` 반환
3. 워커가 Docker 컨테이너에서 컴파일/실행
4. 클라이언트는 폴링으로 상태 조회
5. 완료 시 결과 패널(stdout/stderr/compile/exit code) 표시

## 공용 API / 인터페이스 / 타입

- `GET /api/v1/languages`
  - 응답 타입: `LanguageSpec[]`
- `POST /api/v1/runs`
  - 요청 타입: `CreateRunRequest { languageId, code, stdin }`
  - 응답 타입: `CreateRunResponse { runId, status, pollUrl }`
- `GET /api/v1/runs/:runId`
  - 응답 타입: `RunStatusResponse { runId, status, startedAt, finishedAt, exitCode, stdout, stderr, compileOutput, timeMs, memoryKb, errorType }`
- `POST /api/v1/snippets`
  - 요청 타입: `CreateSnippetRequest { languageId, code, stdin }`
  - 응답 타입: `CreateSnippetResponse { snippetId, url, expiresAt }`
- `GET /api/v1/snippets/:snippetId`
  - 응답 타입: `SnippetResponse { snippetId, languageId, code, stdin, expiresAt }`

### 상태 Enum 고정

- `RunStatus = "queued" | "running" | "succeeded" | "failed" | "timeout" | "compile_error"`

## 프론트엔드 구현 계획

- 페이지
  - `/`: 플레이그라운드 페이지
  - `/s/:snippetId`: 공유 링크 로딩 페이지
- 공통 컴포넌트(커스텀 디자인 시스템)
  - `AppButton`, `AppInput`, `AppModal`, `AppCard`
- Tailwind v4 디자인 토큰(CSS 변수)
  - 색상, 보더, 그림자, 라운드, 타이포 스케일, 간격 스케일 통일
- 아이콘
  - Lucide Vue Next만 사용, 이모지 금지
- 편집기
  - Monaco Editor + 언어별 기본 템플릿 제공
- 모바일
  - 에디터/결과 패널 전환 레이아웃, 실행/결과 확인 기능 동일 제공
- UI 언어
  - 한국어 기본 카피 고정

## 백엔드/샌드박스 구현 계획

- Fastify 모듈
  - `languages`, `runs`, `snippets`, `health`
- 큐
  - in-memory FIFO 큐, 동시 실행 1~2개 제한
- 저장소
  - in-memory Map + TTL 클리너(60초 주기), snippet TTL 24시간
- Docker 실행 정책
  - `--network none`, 메모리 256MB, timeout 10초, 비루트 사용자, 읽기 전용 루트
- 언어별 실행 명령
  - JS: `node main.js`
  - TS: `tsx main.ts`
  - Python: `python main.py`
  - C: `gcc main.c -O2 -o main && ./main`
  - C++: `g++ main.cpp -O2 -std=c++17 -o main && ./main`
  - Java: `javac Main.java && java Main`
- 출력 수집
  - stdout/stderr/compileOutput 분리 저장, 최대 출력 크기 상한 적용

## 테스트 케이스 및 시나리오

- 프론트 단위 테스트
  - `AppButton`, `AppInput`, `AppModal`, `AppCard` 상태/접근성 테스트
- 프론트 통합 테스트
  - 실행 요청 후 `queued → running → succeeded/failed` 폴링 반영 검증
  - 공유 링크 생성/로드 흐름 검증
- 백엔드 단위 테스트
  - 요청 스키마 검증, 상태 전이, TTL 만료 처리
- 백엔드 통합 테스트
  - 6개 언어 Hello World 실행 성공
  - 무한 루프 timeout 처리
  - 메모리 과다 사용 실패 처리
  - 네트워크 차단 확인
  - 컴파일 에러 로그 분리 확인
- E2E 테스트
  - 데스크톱: 코드 작성 → 실행 → 결과 확인 → 링크 공유 → 링크 재조회
  - 모바일: 동일 시나리오(핵심 기능)

## 배포 및 운영 계획

- 로컬 서버 1대에 Docker Compose 배포
- 서비스 구성: `web`, `api`, `runner`(또는 api 내 worker), reverse proxy
- 로그: 요청/실행/오류 로그 파일 또는 stdout 집계
- 운영 문서
  - 실행 제한값, 지원 언어, 링크 만료 정책, known limitations 명시

## 가정 및 기본값

- 서버는 Docker 실행 가능한 Linux 환경
- 단일 인스턴스 운영(메모리 저장소 전제)
- 서버 재시작/재배포 시 임시 링크와 실행 이력 유실 가능
- 남용 방지(레이트리밋/CAPTCHA)는 MVP에서 제외
- 인증/영구 저장/멀티파일 실행은 MVP 범위 밖

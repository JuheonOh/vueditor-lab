# 적용 실행 계획 (구현용)

## 요약

- 첫 단계로 `docs/plans/IMPLEMENTATION_PLAN.md`를 확정한 뒤, Vue 3 + Tailwind CSS 4 기반 서비스를 엔드투엔드로 구축
- 모노레포 구성: `apps/web`, `apps/api`, `apps/runner`, `docker`, `infra`
- 실행 모델: Node.js + Fastify API, Docker 샌드박스, 비동기 잡 + 폴링

## 구현 순서

1. 모노레포 초기화
2. 프론트 구축(Vue 3 + Tailwind CSS 4 + Monaco + Lucide)
3. 공통 UI 컴포넌트 구축(`AppButton`, `AppInput`, `AppModal`, `AppCard`)
4. 실행 UI 구축(언어/코드/stdin/결과 패널)
5. 백엔드 API 구축(`/languages`, `/runs`, `/snippets`)
6. Docker 실행 엔진 구축(timeout 10초, memory 256MB, network none)
7. 메모리 TTL 저장소 구축(snippet 24시간)
8. 공유 링크 흐름 구축
9. 테스트 구축(단위/통합/E2E 핵심)
10. Docker Compose 배포 구성 및 문서화

## 공용 API 타입

- `RunStatus = queued | running | succeeded | failed | timeout | compile_error`
- `CreateRunRequest { languageId, code, stdin }`
- `RunStatusResponse { runId, status, stdout, stderr, compileOutput, exitCode, timeMs, memoryKb }`
- `CreateSnippetRequest { languageId, code, stdin }`
- `CreateSnippetResponse { snippetId, url, expiresAt }`

## 기본 가정

- 단일 인스턴스 + 메모리 저장소
- 서버 재시작 시 데이터 유실 허용
- 인증/영구 저장/멀티파일 실행은 MVP 범위 밖

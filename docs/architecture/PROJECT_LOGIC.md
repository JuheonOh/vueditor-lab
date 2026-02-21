# PROJECT_LOGIC.md

## 1) 프로젝트 로직 개요

이 프로젝트는 사용자가 브라우저에서 코드를 작성하고, 서버에서 격리 실행한 뒤 결과를 확인할 수 있는 멀티언어 실행 서비스다.  
또한 비로그인 상태에서 24시간 유효한 공유 링크(snippet)를 생성하고 재조회할 수 있다.

- 프론트엔드: Vue 3 + Vite + Tailwind CSS 4 + Monaco Editor
- 백엔드: Fastify API + in-memory 저장소/큐
- 실행 엔진: Docker CLI 기반 언어별 러너 이미지
- 저장 정책: 메모리 저장(in-memory), snippet TTL 24시간
- 핵심 제약: 네트워크 차단, 메모리 제한, 실행 시간 제한

핵심 소스:

- `apps/web/src/views/PlaygroundView.vue`
- `apps/api/src/app.ts`
- `apps/api/src/run-service.ts`
- `apps/api/src/runner/docker-runner.ts`

---

## 2) 아키텍처 한눈에 보기

모노레포 구조는 다음과 같이 역할이 분리되어 있다.

- `apps/web`: 사용자 UI, 코드 입력/실행 요청/결과 폴링/공유 링크 화면
- `apps/api`: REST API, 유효성 검증, 실행 큐, 실행 결과/스니펫 저장
- `apps/runner`: 러너 이미지 빌드 스크립트
- `docker`: 언어별 실행 런타임 Dockerfile
- `infra`: Docker Compose 및 Nginx 리버스 프록시 설정

참고 파일:

- `apps/web/package.json`
- `apps/api/package.json`
- `apps/runner/build-images.ps1`
- `infra/docker-compose.yml`
- `infra/nginx.conf`

---

## 3) 실행( Run ) 파이프라인

### 3.1 동작 요약

1. 프론트에서 `POST /api/v1/runs` 호출  
   출처: `apps/web/src/lib/api.ts`, `apps/web/src/views/PlaygroundView.vue`
2. API가 요청 바디를 검증하고 `runId`를 생성해 즉시 `queued` 반환  
   출처: `apps/api/src/routes/runs.ts`, `apps/api/src/store.ts`
3. `RunService`가 비동기 큐에 작업을 enqueue  
   출처: `apps/api/src/run-service.ts`, `apps/api/src/queue.ts`
4. 큐 작업이 `DockerRunner`를 호출해 컨테이너에서 컴파일/실행  
   출처: `apps/api/src/runner/docker-runner.ts`
5. 프론트가 1초 주기로 `GET /api/v1/runs/:runId` 폴링  
   출처: `apps/web/src/views/PlaygroundView.vue`
6. 종료 상태(`succeeded | failed | timeout | compile_error`) 도달 시 폴링 중단

### 3.2 실행 시퀀스 다이어그램

```mermaid
sequenceDiagram
  autonumber
  participant U as User
  participant W as PlaygroundView
  participant API as Fastify API
  participant Q as AsyncQueue
  participant R as DockerRunner
  participant S as InMemoryStore

  U->>W: 실행 버튼 클릭
  W->>API: POST /api/v1/runs { languageId, code, stdin }
  API->>S: createRun(status=queued)
  API->>Q: enqueue(run task)
  API-->>W: 202 { runId, status=queued, pollUrl }

  loop 1초 간격
    W->>API: GET /api/v1/runs/:runId
    API->>S: getRun(runId)
    API-->>W: RunStatusResponse
  end

  Q->>S: updateRun(status=running, startedAt)
  Q->>R: executeRun(language, code, stdin, limits)
  R-->>Q: execution result
  Q->>S: updateRun(status, stdout, stderr, compileOutput, exitCode, finishedAt)
```

### 3.3 상태 전이

```mermaid
stateDiagram-v2
  [*] --> queued
  queued --> running
  running --> succeeded
  running --> failed
  running --> timeout
  running --> compile_error
```

상태 타입:

- `RunStatus = "queued" | "running" | "succeeded" | "failed" | "timeout" | "compile_error"`
- 정의: `apps/api/src/types.ts`, `apps/web/src/types/api.ts`

---

## 4) 공유 링크( Snippet ) 파이프라인

### 4.1 동작 요약

1. 프론트에서 `POST /api/v1/snippets` 호출  
   출처: `apps/web/src/lib/api.ts`, `apps/web/src/views/PlaygroundView.vue`
2. API가 요청 검증 후 `snippetId` 생성, 만료시각(`expiresAt`) 계산  
   출처: `apps/api/src/routes/snippets.ts`, `apps/api/src/store.ts`
3. API가 URL 생성 후 반환 (`{baseUrl}/s/{snippetId}`)
4. 사용자가 `/s/:snippetId`로 접속하면 프론트 라우터가 같은 `PlaygroundView`를 재사용
5. 프론트가 `GET /api/v1/snippets/:snippetId` 호출해 코드/입력값 hydrate

### 4.2 공유 시퀀스 다이어그램

```mermaid
sequenceDiagram
  autonumber
  participant W as PlaygroundView
  participant API as Fastify API
  participant S as InMemoryStore
  participant B as BrowserRouter

  W->>API: POST /api/v1/snippets
  API->>S: createSnippet(expiresAt = now + TTL)
  API-->>W: 201 { snippetId, url, expiresAt }

  W->>B: /s/:snippetId 이동(또는 링크 공유)
  B->>W: route param(snippetId) 전달
  W->>API: GET /api/v1/snippets/:snippetId
  API->>S: getSnippet(snippetId)
  alt 유효
    API-->>W: SnippetResponse
  else 만료/없음
    API-->>W: 404 Snippet not found or expired
  end
```

### 4.3 URL 생성 우선순위

`apps/api/src/routes/snippets.ts` 기준:

1. `PUBLIC_WEB_BASE_URL`가 유효한 URL이면 최우선 사용
2. 요청 `Origin` 헤더가 유효하면 사용
3. 그 외 `x-forwarded-proto` + `x-forwarded-host`(또는 `host`) 조합 사용

주의:

- 프록시/Nginx 뒤 배포 시 `x-forwarded-*` 헤더 전달이 중요
- 기본 로컬 개발에서는 브라우저 origin을 주로 사용

---

## 5) 프론트엔드 상태/이벤트 로직

핵심 파일: `apps/web/src/views/PlaygroundView.vue`

### 5.1 주요 상태(ref/computed)

- 언어/코드 입력:
  - `languages`, `selectedLanguageId`, `code`, `stdin`
- 실행 상태:
  - `runStatus`, `runResult`, `runError`, `loading.run`
- 공유 상태:
  - `shareUrl`, `shareModalOpen`, `loading.share`, `snippetBanner`
- UI 상태:
  - `outputTab` (`stdout|stderr|compile`)
  - `mobilePanel` (`editor|result`)
- 폴링 제어:
  - `pollTimer`, `terminalStatuses`

### 5.2 초기 로딩

- `onMounted`에서 `loadLanguages()` 수행
- 기본 언어는 첫 번째 language
- `code`는 선택 언어의 `template`로 초기화

### 5.3 언어 변경 시 동작

- `watch(selectedLanguageId)`에서:
  - snippet hydrate 중이 아니면 코드 템플릿으로 리셋
  - 기존 실행 결과 초기화(`resetResult`)

### 5.4 실행 버튼 동작

- `runCode()`:
  - 입력 유효 조건: 선택 언어 존재
  - 실행 요청 성공 시 `startPolling(runId)`
  - 실패 시 `runStatus = failed` + 에러 메시지 표시

- `startPolling()`:
  - 즉시 1회 조회 후 1초 interval 반복
  - 종료 상태 도달 시 polling stop

### 5.5 공유 링크 동작

- `createShare()`:
  - `POST /snippets` 호출
  - 반환 URL을 `resolveShareUrl()`로 현재 origin 기준 경로화
  - 모달 오픈

- `copyShareUrl()`:
  - `navigator.clipboard.writeText` 성공/실패 배너 표시

### 5.6 공유 URL 접근 동작 (`/s/:snippetId`)

- `watch(route.params.snippetId)` 및 `onMounted`에서 `loadSnippet(snippetId)` 호출
- snippet 로딩 성공 시:
  - `selectedLanguageId`, `code`, `stdin` hydrate
  - 결과 패널 상태 초기화
  - 만료시각 안내 배너 표시

### 5.7 Modal 닫힘 동작(드래그 예외 포함)

핵심 파일: `apps/web/src/components/ui/AppModal.vue`

- 배경(backdrop)에서 `mousedown`이 시작된 경우에만 `click`에서 close emit
- 따라서:
  - 모달 바깥 클릭: 닫힘
  - 모달 내부에서 드래그 시작 후 바깥에서 mouseup/click: 닫히지 않음
- `Escape` 키 입력 시 닫힘

---

## 6) 백엔드 서비스 로직

### 6.1 앱 조립(bootstrap)

핵심 파일: `apps/api/src/app.ts`

- Fastify 인스턴스 생성 + CORS `origin: true`
- 의존성 조립:
  - `InMemoryStore`
  - `AsyncQueue`
  - `DockerRunner`
  - `RunService`
- 라우트 등록:
  - `health`, `languages`, `runs`, `snippets`
- 정리 작업:
  - `cleanupExpired()`를 `CLEANUP_INTERVAL_MS` 주기(setInterval)로 실행
  - `onClose` hook에서 timer 정리

### 6.2 실행 서비스 (`RunService`)

핵심 파일: `apps/api/src/run-service.ts`

- `createRun(input)`:
  - `languageId` 유효성 검사(`getLanguageById`)
  - run 레코드 생성(status=`queued`)
  - 큐 작업 등록
- 큐 작업 내부:
  - `running` 전이 + `startedAt` 기록
  - `runner.executeRun(...)` 수행
  - 결과를 run 레코드에 반영(`stdout`, `stderr`, `compileOutput`, `exitCode`, `timeMs`, `errorType`)
  - 예외 발생 시 `failed` + `runner_exception`

### 6.3 큐(`AsyncQueue`)

핵심 파일: `apps/api/src/queue.ts`

- in-memory FIFO
- `concurrency`만큼 동시 처리
- 작업 실패는 큐 전체를 멈추지 않고 개별 swallow 후 다음 작업 진행

### 6.4 저장소(`InMemoryStore`)

핵심 파일: `apps/api/src/store.ts`

- runs/snippets를 `Map`으로 저장
- run:
  - 생성/조회/패치 업데이트 지원
  - 별도 TTL 없음(프로세스 생존 동안 유지)
- snippet:
  - 생성 시 `expiresAt = now + snippetTtlMs`
  - 조회 시 만료면 즉시 삭제 후 `undefined`
  - `cleanupExpired()`에서 주기 삭제

### 6.5 라우트 상세

- `GET /api/v1/health`: `{ ok: true }`  
  출처: `apps/api/src/routes/health.ts`
- `GET /api/v1/languages`: 프론트용 언어 목록 반환  
  출처: `apps/api/src/routes/languages.ts`
- `POST /api/v1/runs`:
  - zod 검증
  - `202 Accepted` + `{ runId, status, pollUrl }`  
    출처: `apps/api/src/routes/runs.ts`
- `GET /api/v1/runs/:runId`:
  - 존재하지 않으면 `404`
- `POST /api/v1/snippets`:
  - zod 검증 + 언어 검증 + URL 구성
  - `201 Created` + `{ snippetId, url, expiresAt }`  
    출처: `apps/api/src/routes/snippets.ts`
- `GET /api/v1/snippets/:snippetId`:
  - 만료/미존재면 `404`

---

## 7) 샌드박스 보안/리소스 제한

핵심 파일: `apps/api/src/runner/docker-runner.ts`

### 7.1 실행 방식

- 요청마다 임시 workspace 디렉터리 생성
- 소스/stdin/runner 스크립트 생성
- `docker run`으로 언어 이미지에서 스크립트 실행
- 완료 후 workspace 강제 삭제

### 7.2 Docker 런타임 제한

실행 인자:

- `--network none`
- `--memory {limits.memoryMb}m`
- `--pids-limit 64`
- `--cpus 1`
- `--read-only`
- `--tmpfs /tmp:rw,noexec,nosuid,size=64m`
- `-v {workspace}:/workspace`

### 7.3 비루트 실행

러너 이미지(`docker/*.Dockerfile`) 모두 `runner` 사용자로 실행:

- `docker/node.Dockerfile`
- `docker/python.Dockerfile`
- `docker/cpp.Dockerfile`
- `docker/java.Dockerfile`

### 7.4 컴파일/실행 분리와 결과 매핑

- 컴파일 단계 실패 시 내부 exit code `42`로 구분(`COMPILE_ERROR_EXIT`)
- 결과 파일:
  - `compile.log`
  - `stdout.log`
  - `stderr.log`
  - `exit.code`
- 최종 상태 매핑:
  - compile 실패 -> `compile_error`
  - timeout -> `timeout`
  - run exit code 0 -> `succeeded`
  - run exit code 비정상 -> `failed`

### 7.5 출력 크기 상한

- `truncateOutput`으로 UTF-8 byte 기준 `outputLimitBytes` 제한
- 초과 시 `...[truncated]` suffix 추가

---

## 8) 데이터 모델 및 상태 전이

타입 출처: `apps/api/src/types.ts`, `apps/web/src/types/api.ts`

### 8.1 핵심 타입

- `CreateRunRequest`: `{ languageId, code, stdin }`
- `CreateRunResponse`: `{ runId, status, pollUrl }`
- `RunStatusResponse`: 실행 상태 및 결과 필드
- `CreateSnippetRequest`: `{ languageId, code, stdin }`
- `CreateSnippetResponse`: `{ snippetId, url, expiresAt }`
- `SnippetResponse`: snippet 본문 데이터

### 8.2 Run 레코드 lifecycle

초기 생성:

- `status=queued`
- `stdout/stderr/compileOutput=""`
- `exitCode/timeMs/memoryKb/errorType=null`

진행:

- 실행 시작 시 `running + startedAt`
- 종료 시 최종 status + `finishedAt` + 결과 필드

---

## 9) 공용 API 명세 스냅샷

### 9.1 언어 목록

- `GET /api/v1/languages`
- 200 응답: `LanguageSpec[]` (프론트에 필요한 필드만)
  - `id`, `label`, `monacoLanguage`, `template`

### 9.2 실행 생성

- `POST /api/v1/runs`
- 요청 검증(`zod`):
  - `languageId`: `string().min(1)`
  - `code`: `string().min(1).max(100_000)`
  - `stdin`: `string().max(20_000).default("")`
- 성공: `202 Accepted`
- 실패:
  - 400 invalid body
  - 400 unsupported language

### 9.3 실행 조회

- `GET /api/v1/runs/:runId`
- 성공: 200 + `RunRecord`
- 실패:
  - 400 invalid runId
  - 404 run not found

### 9.4 스니펫 생성

- `POST /api/v1/snippets`
- 요청 검증은 runs와 동일한 크기 제한
- 성공: 201 + `{ snippetId, url, expiresAt }`
- 실패:
  - 400 invalid body
  - 400 unsupported language

### 9.5 스니펫 조회

- `GET /api/v1/snippets/:snippetId`
- 성공: 200 + `SnippetRecord`
- 실패:
  - 400 invalid snippetId
  - 404 snippet not found or expired

---

## 10) 환경변수/배포 구성

핵심 파일:

- `apps/api/src/config.ts`
- `infra/docker-compose.yml`
- `apps/web/vite.config.ts`

### 10.1 API 기본값(`config.ts`)

- `API_HOST=0.0.0.0`
- `API_PORT=3000`
- `RUN_TIMEOUT_MS=10000`
- `RUN_MEMORY_MB=256`
- `RUN_OUTPUT_LIMIT_BYTES=65536`
- `RUN_QUEUE_CONCURRENCY=1`
- `SNIPPET_TTL_MS=86400000` (24h)
- `CLEANUP_INTERVAL_MS=60000` (60s)

### 10.2 배포 환경값(`infra/docker-compose.yml`)

- `RUN_TIMEOUT_MS=10000`
- `RUN_MEMORY_MB=256`
- `RUN_QUEUE_CONCURRENCY=1`
- `SNIPPET_TTL_MS=86400000`
- API 컨테이너에서 Docker 실행을 위해 `/var/run/docker.sock` 마운트

즉, 실행 제한의 우선순위는:

1. 배포 환경변수(`docker-compose.yml`, 실제 운영값)
2. 코드 기본값(`apps/api/src/config.ts`)

### 10.3 웹 개발 서버 프록시

`apps/web/vite.config.ts`:

- 개발 중 `/api/v1` 요청을 `http://127.0.0.1:3000`으로 프록시
- `server.allowedHosts` 설정으로 외부 도메인 접근 제어

---

## 11) 테스트 현황과 신뢰 범위

### 11.1 백엔드 테스트

파일:

- `apps/api/test/routes.test.ts`
- `apps/api/test/run-service.test.ts`
- `apps/api/test/store.test.ts`

검증되는 항목:

- 언어 목록 응답
- run 생성 후 상태 완료 폴링
- snippet 생성/조회
- compile_error 상태 반영
- snippet TTL 만료 처리

### 11.2 프론트 테스트

파일:

- `apps/web/src/test/components/AppButton.spec.ts`
- `apps/web/src/test/components/AppInput.spec.ts`
- `apps/web/src/test/components/AppCard.spec.ts`
- `apps/web/src/test/components/AppModal.spec.ts`

검증되는 항목:

- 버튼 렌더/로딩 disabled
- 입력 emit/textarea 모드
- 카드 렌더
- 모달 close 이벤트(버튼/백드롭/드래그 예외)

### 11.3 현재 신뢰 범위와 테스트 갭

현재 보장되는 범위:

- 핵심 API 계약과 상태 전이의 기본 동작
- UI 기본 컴포넌트 이벤트 동작

미검증/부족 영역:

- 실제 Docker 컨테이너를 사용하는 E2E 실행 테스트
- 프론트 전체 통합 시나리오(언어 변경, 폴링 실패, 모바일 전환)
- 부하/동시성/대량 출력 상황 성능 테스트
- 보안 하드닝 검증(추가 seccomp/apparmor 정책 등)

---

## 12) 에러 처리 매트릭스

| 영역        | 조건               | 상태/응답                                            | 사용자 영향           |
| ----------- | ------------------ | ---------------------------------------------------- | --------------------- |
| Runs API    | body invalid       | 400 `Invalid request body`                           | 실행 요청 실패 메시지 |
| Runs API    | 언어 미지원        | 400 `Unsupported languageId`                         | 실행 불가             |
| Runs API    | runId 없음         | 404 `Run not found`                                  | 폴링 중 오류 표시     |
| Runner      | 컴파일 실패        | `compile_error` + `compileOutput`                    | 컴파일 로그 탭 확인   |
| Runner      | 시간 초과          | `timeout` + `errorType=time_limit_exceeded`          | 실행 중단             |
| Runner      | 인프라 예외        | `failed` + `runner_exception`/`infrastructure_error` | 실행 실패 메시지      |
| Snippet API | body invalid       | 400 `Invalid request body`                           | 공유 생성 실패        |
| Snippet API | 언어 미지원        | 400 `Unsupported languageId`                         | 공유 생성 실패        |
| Snippet API | 만료/미존재        | 404 `Snippet not found or expired`                   | 공유 링크 로드 실패   |
| Clipboard   | 브라우저 권한 실패 | 프론트 배너 오류 메시지                              | 수동 복사 필요        |

---

## 13) Known Limitations

1. 단일 인스턴스 + 메모리 저장소 구조라 서버 재시작 시 run/snippet 데이터가 유실된다.  
   출처: `apps/api/src/store.ts`
2. run 데이터는 TTL 정리가 없어 프로세스 수명 동안 누적될 수 있다.  
   출처: `apps/api/src/store.ts`
3. 남용 방지(인증, rate limit, CAPTCHA)가 없다.
4. 멀티 파일 프로젝트 실행, 패키지 설치, 디버깅 세션 등은 지원하지 않는다.
5. 실제 운영 보안을 위해서는 Docker 데몬 권한, 호스트 격리 정책, 네트워크/리소스 정책을 추가 하드닝해야 한다.
6. 프론트 헤더 문구와 실제 운영 env 값이 어긋나면 사용자 혼선이 생기므로 변경 시 동기화 관리가 필요하다(현재는 10초로 일치).  
   출처: `apps/web/src/views/PlaygroundView.vue`, `infra/docker-compose.yml`

---

## 부록) 지원 언어 및 실행 명령

출처: `apps/api/src/languages.ts`

- JavaScript: `node main.js`
- TypeScript: `tsx main.ts`
- Python: `python main.py`
- C: `gcc main.c -O2 -o main && ./main`
- C++: `g++ main.cpp -O2 -std=c++17 -o main && ./main`
- Java: `javac Main.java && java Main`

이미지 매핑:

- Node/TypeScript: `vueditor-node-runner:latest`
- Python: `vueditor-python-runner:latest`
- C/C++: `vueditor-cpp-runner:latest`
- Java: `vueditor-java-runner:latest`

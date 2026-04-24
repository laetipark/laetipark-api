# LaetiPark API 작업 하네스

이 문서는 에이전트와 개발자가 작업 전후에 참조하는 하네스다. 사용자용 프로젝트 소개와 API 예시는 루트 `README.md`, 배포/운영 절차는 `docs/deploy.md`, 공통 에이전트 규칙은 `AGENTS.md`를 기준으로 한다.

## 1. 문서 역할

- `AGENTS.md`: 에이전트 공통 행동 규칙
- `CLAUDE.md`: Claude 계열 도구용 진입 문서
- `docs/README.md`: 작업 유형별 체크리스트와 검증 하네스
- `README.md`: 프로젝트 소개, 로컬 실행, 공개 API 예시
- `docs/deploy.md`: 배포, PM2, 운영 health check

## 2. 작업 시작 체크리스트

- `git status --short`로 기존 변경을 확인한다.
- 요청을 작업 유형으로 분류한다: 일반 NestJS, 공개 API, env/config, DB/TypeORM, chat/llama-server, 배포/운영, 문서-only.
- 관련 파일은 수정 전에 먼저 읽는다.
- 기존 패턴을 우선 사용하고, 새 helper나 추상화는 실제 중복이나 복잡도를 줄일 때만 추가한다.
- `dist`, `node_modules`, `.env`는 직접 수정하지 않는다.

## 3. 작업 유형별 하네스

### 일반 NestJS 코드 변경

- 먼저 읽을 파일: 관련 module의 controller, service, DTO, entity, spec
- 확인할 영향: route binding, DTO validation, service 책임, 기존 spec coverage
- 문서 갱신: 공개 사용법이나 예시가 바뀌지 않으면 보통 불필요
- 검증 명령: `npm test`, `npm run build`

### 공개 API 변경

- 먼저 읽을 파일: 관련 controller, DTO, service, spec, 루트 `README.md`
- 확인할 영향: request/response shape, `class-validator` 규칙, backward compatibility, 한국어 에러 메시지
- 문서 갱신: API 예시나 응답 필드가 바뀌면 루트 `README.md`
- 검증 명령: `npm test`, `npm run build`

### Env/Config 변경

- 먼저 읽을 파일: `.env.example`, `src/config/app-config.validation.ts`, `docs/deploy.md`
- 확인할 영향: 필수값, 기본값, 타입 변환, 운영 배포 영향, secret 노출 여부
- 문서 갱신: 실행/배포 env가 바뀌면 루트 `README.md` 또는 `docs/deploy.md`
- 검증 명령: `npm test`, `npm run build`

### DB/TypeORM 변경

- 먼저 읽을 파일: 관련 entity, repository 사용 지점, `src/database/data-source.ts`, `src/database/migrations`
- 확인할 영향: entity와 migration 일치, 기존 SQL/문서 영향, `synchronize: false` 유지
- 문서 갱신: schema나 migration 절차가 바뀌면 루트 `README.md`, `docs/deploy.md`, 필요 시 `sql`
- 검증 명령: `npm test`, `npm run build`, migration command 실행 가능성 확인

### Chat/llama-server 변경

- 먼저 읽을 파일: `src/chat` controller/service/DTO/entity/spec, `.env.example`, config validation, 루트 `README.md`
- 확인할 영향: `LLAMA_*` 설정, timeout, sampling parameter, `enableThinking`, `LLAMA_REASONING_FORMAT`, vision 입력, DB 저장 범위
- 문서 갱신: 요청 예시, llama-server 실행 전제, vision 처리, 오류 안내가 바뀌면 루트 `README.md`와 필요 시 `docs/deploy.md`
- 검증 명령: `npm test`, `npm run build`; upstream 이슈는 API host 기준 `/v1/models` reachability 확인

### 배포/운영 변경

- 먼저 읽을 파일: `docs/deploy.md`, `ecosystem.config.cjs`, 루트 `README.md`
- 확인할 영향: `npm run migration:run`, `npm run pm2:start`, PM2 logs, `/health`, Nginx/HTTPS, 방화벽, DNS
- 문서 갱신: 운영 절차가 바뀌면 `docs/deploy.md`; 사용자 실행 흐름도 바뀌면 루트 `README.md`
- 검증 명령: `npm run build`, 필요 시 `curl http://localhost:3000/health`

### 문서-only 변경

- 먼저 읽을 파일: 변경 대상 문서와 그 문서가 참조하는 기준 문서
- 확인할 영향: 문서 역할 충돌, 중복 지시, secret 또는 로컬 `.env` 값 노출 여부
- 문서 갱신: 규칙이나 하네스가 바뀌면 `AGENTS.md`, `CLAUDE.md`, `docs/README.md` 정합성 확인
- 검증 명령: `git diff -- AGENTS.md CLAUDE.md docs/README.md`, heading 구조 확인

## 4. 명령어 하네스

```bash
npm ci
npm test
npm run lint
npm run build
npm run migration:run
npm run start:prod
```

- 일반 코드 변경: `npm test`, `npm run build`
- lint/style 영향: `npm run lint`
- DB migration 변경: `npm run build` 후 migration command 실행 가능성 확인
- 운영 실행 확인: `curl http://localhost:3000/health`
- 문서-only 변경: 관련 문서 diff와 heading 구조 확인

## 5. 문서 갱신 트리거

- 공개 API 예시, 요청/응답 필드, 실행 방법 변경: `README.md`
- 배포, PM2, migration 순서, Nginx/방화벽, health check 변경: `docs/deploy.md`
- 에이전트 규칙, 작업 순서, 검증 명령, 체크리스트 변경: `AGENTS.md`, `CLAUDE.md`, `docs/README.md`

## 6. 작업 보고 형식

- 변경 파일과 핵심 변경 내용을 짧게 보고한다.
- 실행한 검증 명령과 결과를 명확히 적는다.
- 실행하지 못한 검증이 있으면 필요한 서비스, DB, env 등 blocker를 함께 적는다.

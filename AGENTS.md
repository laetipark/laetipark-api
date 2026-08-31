# AGENTS.md

## 문서 역할과 읽는 순서

- 이 문서는 이 저장소에서 작업하는 코드 에이전트의 공통 규칙이다.
- 작업 시 먼저 이 파일에서 공통 원칙을 확인하고, `docs/README.md`에서 관련 문서를 찾은 뒤 실제 작업 절차는 `docs/workflow.md`의 작업 유형별 하네스를 따른다.
- 빠른 시작은 루트 `README.md`, 공개 API는 `docs/api.md`, 로컬 프런트엔드는 `docs/frontend.md`, 배포/운영은 `docs/deploy.md`를 기준으로 삼는다.
- `CLAUDE.md`는 Claude 계열 도구용 진입 문서다. 규칙 문서를 바꿀 때는 `AGENTS.md`, `CLAUDE.md`, `docs/README.md`가 서로 충돌하지 않는지 확인한다.

## Communication

- 사용자에게 보내는 답변과 작업 중간 보고는 기본적으로 한국어로 작성한다.
- 코드, 명령어, 로그, 파일 경로, 식별자, API 필드명은 원문 표기를 유지한다.
- 작업 중간 보고는 현재 확인 중인 파일, 변경하려는 범위, 검증 결과를 짧고 구체적으로 전달한다.

## 공통 작업 원칙

- 이 저장소는 NestJS 11, TypeScript, TypeORM, MySQL 기반 API 서버로 다룬다.
- `frontend/`는 API를 로컬 또는 정적 환경에서 확인하기 위한 React/Vite 클라이언트다. 프런트엔드 작업은 API 계약과 별도 package lock을 함께 확인한다.
- 새 구조나 추상화를 만들기 전에 기존 module, controller, service, DTO, entity, migration, spec 패턴을 먼저 따른다.
- 런타임 API, TypeScript 타입, DB schema 변경은 명시적인 요청이 있을 때만 수행한다.
- 파일 검색은 우선 `rg`/`rg --files`를 사용한다.
- 작업 전 `git status --short`로 사용자의 기존 변경을 확인하고, 직접 만든 변경이 아닌 파일은 되돌리지 않는다.
- `.prettierrc` 설정을 따른다: single quote, trailing comma 없음, print width 120.
- 불필요한 추상화, 범용 helper, 대규모 리팩터링은 피하고 요청 범위에 맞게 작게 변경한다.
- 코드 주석은 복잡한 의도를 설명할 때만 짧게 추가한다.

## 작업 유형별 공통 규칙

- controller는 HTTP 입출력, route binding, DTO 수신에 집중한다.
- service에 비즈니스 로직, 외부 호출, 저장소 조합 로직을 둔다.
- 공개 요청 body/query/param은 DTO와 `class-validator`로 검증한다.
- 공개 API의 request/response shape를 바꾸면 DTO validation, README 예시, 관련 spec을 함께 확인한다.
- 기존 endpoint의 backward compatibility를 우선 고려하고, breaking change는 명시적인 요청이 있을 때만 반영한다.
- env 기반 동작을 추가하거나 바꾸면 `.env.example`, `src/config/app-config.validation.ts`, `docs/deploy.md` 영향을 함께 확인한다.
- TypeORM `synchronize: false` 원칙을 유지한다.
- DB schema 변경은 `src/database/migrations`의 TypeORM migration으로 처리한다.
- entity를 변경할 때는 대응 migration과 기존 SQL/문서 영향도 함께 확인한다.
- 에러 메시지는 현재 코드처럼 사용자에게 전달 가능한 한국어 문장을 우선 사용한다.
- chat/llama-server 연동 변경은 `LLAMA_*` 설정, timeout, 반복 응답 필터링, vision 입력 처리, DB 저장 범위에 미치는 영향을 함께 확인한다.
- secret 값이나 로컬 `.env` 값은 문서나 코드에 하드코딩하지 않는다.

## 문서 갱신 원칙

- 공개 API 사용법이나 요청/응답이 바뀌면 `docs/api.md`를, 빠른 시작이 바뀌면 루트 `README.md`를 확인한다.
- 프런트엔드 실행, 환경 변수, proxy 또는 정적 빌드 방식이 바뀌면 `docs/frontend.md`를 확인한다.
- 배포, PM2, migration 실행 순서, Nginx/방화벽, 운영 health check가 바뀌면 `docs/deploy.md`를 확인한다.
- 에이전트 작업 절차, 검증 명령, 체크리스트가 바뀌면 `docs/workflow.md`를 갱신하고 `docs/README.md`의 문서 연결을 확인한다.
- 작업 유형별 세부 체크리스트는 `docs/workflow.md`를 기준으로 관리한다.

## 검증과 로컬 파일

- 일반 코드 변경 후에는 `npm test`와 `npm run build`를 기본 검증으로 실행한다.
- `frontend/` 변경 후에는 `npm run frontend:build`를 실행한다.
- 의존성 변경 후에는 해당 package root에서 `npm audit` 결과와 lockfile diff를 확인한다.
- lint나 formatting 영향이 있는 변경은 `npm run lint` 또는 관련 formatter 실행 가능 여부를 확인한다.
- DB migration 관련 변경은 build 후 migration command 실행 가능성을 확인한다.
- 필요한 서비스, DB, env 누락으로 검증이 불가능하면 실행한 검증과 blocker를 명확히 보고한다.
- `dist`, `node_modules`, `.env`는 직접 수정 대상으로 보지 않는다.
- 생성물이나 로컬 설정 파일 변경으로 문제를 해결하지 말고, 원본 소스와 설정 템플릿을 수정한다.

# CLAUDE.md

## Claude 진입 규칙

- 이 문서는 Claude 계열 도구가 이 저장소에서 작업할 때 읽는 진입 규칙이다.
- 공통 행동 규칙은 `AGENTS.md`를 기준으로 따른다.
- `docs/README.md`에서 관련 문서를 찾고, 실제 작업 절차와 체크리스트는 `docs/workflow.md`의 작업 유형별 하네스를 사용한다.
- 빠른 시작은 루트 `README.md`, 공개 API는 `docs/api.md`, 로컬 프런트엔드는 `docs/frontend.md`, 배포/운영은 `docs/deploy.md`를 기준으로 삼는다.

## 작업 방식

- 사용자에게 보내는 답변과 작업 중간 보고는 기본적으로 한국어로 작성한다.
- 코드, 명령어, 로그, 파일 경로, 식별자, API 필드명은 원문 표기를 유지한다.
- 작업 전 `git status --short`로 기존 변경을 확인하고, 사용자가 만든 변경을 되돌리지 않는다.
- 이 저장소는 NestJS 11, TypeScript, TypeORM, MySQL 기반 API 서버로 다룬다.
- `frontend/` 변경 시 API 계약, Vite 환경 변수, 별도 package lock과 `npm run frontend:build`를 함께 확인한다.
- 새 구조나 추상화보다 기존 module, service, DTO, entity, migration, spec 패턴을 우선한다.
- 검증 명령과 문서 갱신 트리거는 `docs/workflow.md`에서 작업 유형에 맞게 확인한다.
- 규칙이나 workflow를 수정할 때는 `AGENTS.md`, `CLAUDE.md`, `docs/README.md`, `docs/workflow.md`가 서로 충돌하지 않는지 확인한다.

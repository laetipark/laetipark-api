# AGENTS.md

## Communication

- 사용자에게 보내는 답변과 작업 중간 보고는 기본적으로 한국어로 작성한다.
- 코드, 명령어, 로그, 파일 경로, 식별자, API 필드명은 원문 표기를 유지한다.

## Project Context

- 이 저장소는 NestJS 11, TypeScript, TypeORM, MySQL 기반 API 서버로 다룬다.
- 새 구조나 추상화를 만들기 전에 기존 모듈, 서비스, DTO, entity, migration 패턴을 먼저 따른다.
- 런타임 API, TypeScript 타입, DB schema 변경은 명시적인 요청이 있을 때만 수행한다.

## Code Style

- `.prettierrc` 설정을 따른다: single quote, trailing comma 없음, print width 120.
- 불필요한 추상화, 범용 helper, 대규모 리팩터링은 피하고 요청 범위에 맞게 작게 변경한다.
- 코드 주석은 복잡한 의도를 설명할 때만 짧게 추가한다.

## NestJS Structure

- controller는 HTTP 입출력, route binding, DTO 수신에 집중한다.
- service에 비즈니스 로직, 외부 호출, 저장소 조합 로직을 둔다.
- 공개 요청 body/query/param은 DTO와 `class-validator`로 검증한다.
- 새 기능은 관련 module 안에 controller, service, DTO, entity, spec 구조를 맞춰 배치한다.

## Database Rules

- TypeORM `synchronize: false` 원칙을 유지한다.
- DB schema 변경은 `src/database/migrations`의 TypeORM migration으로 처리한다.
- entity를 변경할 때는 대응 migration과 기존 SQL/문서 영향도 함께 확인한다.
- migration-sensitive 변경은 datasource 설정(`src/database/data-source.ts`)과 빌드 산출물 경로를 고려한다.

## Config Rules

- env 기반 동작을 추가하거나 바꿀 때는 `.env.example`과 `src/config/app-config.validation.ts`를 함께 검토한다.
- 필수 env, 기본값, 타입 변환, 운영 배포 문서(`docs/deploy.md`) 영향 여부를 확인한다.
- secret 값이나 로컬 `.env` 값은 문서나 코드에 하드코딩하지 않는다.

## API Rules

- 공개 API의 request/response shape를 바꾸면 DTO validation, README 예시, 관련 spec을 함께 확인한다.
- 기존 endpoint의 backward compatibility를 우선 고려하고, breaking change는 명시적인 요청이 있을 때만 반영한다.
- 에러 메시지는 현재 코드처럼 사용자에게 전달 가능한 한국어 문장을 우선 사용한다.

## Validation

- 일반 코드 변경 후에는 `npm test`와 `npm run build`를 기본 검증으로 실행한다.
- DB migration 관련 변경은 build 후 migration command 실행 가능성을 확인한다.
- 필요한 서비스, DB, env 누락으로 검증이 불가능하면 실행한 검증과 blocker를 명확히 보고한다.

## Generated/Local Files

- `dist`, `node_modules`, `.env`는 직접 수정 대상으로 보지 않는다.
- 생성물이나 로컬 설정 파일 변경으로 문제를 해결하지 말고, 원본 소스와 설정 템플릿을 수정한다.

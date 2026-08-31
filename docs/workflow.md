# LaetiPark API 개발 작업 하네스

이 문서는 변경 작업의 절차와 완료 기준을 정의한다. 공통 행동 원칙은 [AGENTS.md](../AGENTS.md), Claude 진입 규칙은 [CLAUDE.md](../CLAUDE.md), 문서 탐색은 [문서 인덱스](README.md)를 따른다.

## 문서 책임

| 내용                                   | 정본                           |
| -------------------------------------- | ------------------------------ |
| 빠른 시작과 주요 명령                  | [루트 README](../README.md)    |
| 공개 HTTP API와 llama-server 전달 규칙 | [API 명세](api.md)             |
| React/Vite 클라이언트 실행과 빌드      | [로컬 프런트엔드](frontend.md) |
| 환경 변수, migration, PM2, Nginx       | [배포 및 운영](deploy.md)      |
| 에이전트 공통 행동                     | [AGENTS.md](../AGENTS.md)      |
| 변경 유형별 작업 절차                  | 이 문서                        |

## 작업 시작 체크리스트

1. `git status --short --branch`로 branch와 기존 변경을 확인한다.
2. 사용자 변경과 생성물·로컬 설정을 구분한다.
3. 요청을 아래 작업 유형 중 하나 이상으로 분류한다.
4. 관련 코드, spec, 정본 문서를 수정 전에 읽는다.
5. API·DB·운영 동작을 바꾸는 작업인지 권한과 범위를 확인한다.

공통 보호 대상:

- 사용자가 만든 기존 변경을 되돌리지 않는다.
- `.env`, `.env.local`, `node_modules/`, `dist/`, `frontend/dist/`를 소스 수정 대상으로 사용하지 않는다.
- secret과 실제 운영 endpoint를 코드·문서·로그에 남기지 않는다.
- TypeORM `synchronize: false`를 유지한다.

## 작업 유형별 하네스

### 일반 NestJS 변경

- 먼저 읽기: 관련 module, controller, service, DTO, entity, spec
- 확인: route binding, validation, service 책임, 예외 형식, 기존 coverage
- 문서: 공개 동작이 바뀌지 않으면 보통 불필요
- 검증: `npm test`, `npm run lint`, `npm run build`

### 공개 API 변경

- 먼저 읽기: controller, DTO, service, spec, [API 명세](api.md)
- 확인: request/response shape, field limit, backward compatibility, 오류 status와 message
- 문서: API 명세를 반드시 갱신하고 빠른 예시가 바뀌면 루트 README도 확인
- 검증: 관련 spec, `npm test`, `npm run lint`, `npm run build`

### Chat 또는 llama-server 변경

- 먼저 읽기: `src/chat/`, `.env.example`, config validation, [API 명세](api.md)
- 확인: prompt history, 저장 시점, timeout, sampling, thinking, reasoning format, vision, 반복 응답 차단
- 문서: 요청 필드나 upstream 전달 규칙은 API 명세, 운영 설정은 배포 문서에 반영
- 검증: `npm test`, `npm run build`; 필요 시 API 호스트에서 `/v1/models` 확인

### Env/Config 변경

- 먼저 읽기: `.env.example`, `src/config/app-config.validation.ts`, [배포 및 운영](deploy.md)
- 확인: required key, default, parse 방식, secret 여부, PM2 환경 갱신
- 문서: 변수 표와 예시를 함께 갱신
- 검증: `npm test`, `npm run build`, example과 validation key 대조

### DB/TypeORM 변경

- 먼저 읽기: entity, repository 사용 지점, datasource, 기존 migration, 관련 spec
- 확인: entity와 migration 일치, index·constraint, 기존 데이터, `synchronize: false`, rollback 가능성
- 문서: schema나 배포 순서가 바뀌면 배포 문서와 필요 시 `sql/` 확인
- 검증: `npm test`, `npm run build`, migration command가 compiled path를 찾는지 확인

### 프런트엔드 변경

- 먼저 읽기: `frontend/src/`, `frontend/vite.config.ts`, [로컬 프런트엔드](frontend.md), [API 명세](api.md)
- 확인: API path와 field limit, dev proxy, `VITE_*`, CORS, loading·error state, 별도 lockfile
- 문서: 실행·환경 변수·빌드 방식이 바뀌면 프런트엔드 문서와 필요 시 루트 README 갱신
- 검증: `npm run frontend:build`; 의존성 변경이면 `npm --prefix frontend audit`

### 의존성 변경

- 먼저 읽기: 해당 `package.json`, lockfile, 사용하는 import와 build 설정
- 확인: semver 범위, direct/transitive 영향, runtime/dev 구분, audit 결과
- 원칙: `--force` 업그레이드나 major 변경을 자동으로 가정하지 않는다.
- 검증: 영향받는 test·lint·build와 해당 package root의 `npm audit`

### 배포/운영 변경

- 먼저 읽기: [배포 및 운영](deploy.md), `ecosystem.config.cjs`, `start.sh`, 관련 package script
- 확인: install, build, migration, PM2, health, Nginx, firewall, DNS 순서
- 문서: 운영 절차가 바뀌면 배포 문서를 반드시 갱신
- 검증: `npm run build`; 안전할 때만 로컬 health와 실제 운영 명령 확인

### 문서-only 변경

- 먼저 읽기: 변경 대상과 연결된 정본 문서, 실제 코드·설정
- 확인: 중복, 링크, heading 계층, 명령 실행 위치, secret 노출, 코드와의 불일치
- 문서: 규칙 참조가 바뀌면 `AGENTS.md`, `CLAUDE.md`, 문서 인덱스의 정합성 확인
- 검증: `git diff --check`, Markdown link와 code path 존재 여부, heading 구조 확인

## 검증 명령 매트릭스

| 변경 범위       | 최소 검증                                           |
| --------------- | --------------------------------------------------- |
| 백엔드 코드     | `npm test`, `npm run lint`, `npm run build`         |
| 프런트엔드 코드 | `npm run frontend:build`                            |
| root 의존성     | 백엔드 검증 + `npm audit`                           |
| frontend 의존성 | 프런트엔드 빌드 + `npm --prefix frontend audit`     |
| DB migration    | 백엔드 build + migration compiled path 확인         |
| 배포 설정       | build + 관련 설정 문법 + 가능한 범위의 health check |
| 문서-only       | `git diff --check`, 링크·heading·명령 대조          |

전체 검증 명령:

```bash
npm test
npm run lint
npm run build
npm run frontend:build
npm audit
npm --prefix frontend audit
```

DB 또는 운영 서비스가 필요한 검증은 환경과 권한이 준비된 경우에만 실행한다. 실행할 수 없으면 생략 사실과 blocker를 보고한다.

## 완료 체크리스트

- 요청 범위를 충족하고 불필요한 리팩터링을 만들지 않았다.
- 사용자 변경과 로컬 설정을 보존했다.
- API, 타입, migration, 문서가 서로 일치한다.
- 새 파일이 `.gitignore`에 잘못 가려지거나 secret을 포함하지 않는다.
- 관련 test·lint·build·audit 결과를 확인했다.
- `git diff --check`가 통과한다.
- `git status --short`에서 의도한 파일만 변경됐다.

## 작업 보고

- 변경한 파일과 사용자 관점의 효과를 먼저 설명한다.
- 실행한 검증과 결과를 명확히 적는다.
- 실행하지 못한 검증, 운영 반영 여부, 남은 위험을 구분해 적는다.
- commit 또는 push를 수행했다면 hash와 원격 반영 여부를 함께 보고한다.

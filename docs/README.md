# LaetiPark API 문서

이 디렉터리는 상세 문서를 목적별로 나눠 관리한다. 루트 `README.md`는 프로젝트 소개와 빠른 시작을, `AGENTS.md`와 `CLAUDE.md`는 에이전트 규칙을 담당한다.

## 문서 구성

| 문서 | 역할 | 먼저 볼 때 |
| --- | --- | --- |
| `docs/api.md` | 공개 API, chat 요청/응답, image input, llama-server 연동 조건 | endpoint나 요청/응답 예시를 확인할 때 |
| `docs/deploy.md` | 배포, PM2, migration, health check, Nginx/방화벽 전환 | 서버 배포나 운영 절차를 확인할 때 |
| `docs/workflow.md` | 에이전트 작업 하네스, 작업 유형별 체크리스트, 검증 명령 | 코드/문서 변경 전후 작업 절차를 확인할 때 |

## 읽는 순서

- API 사용법이나 공개 동작을 확인할 때: `docs/api.md`
- 운영 배포 절차를 확인할 때: `docs/deploy.md`
- 에이전트가 변경 작업을 수행할 때: `AGENTS.md` 또는 `CLAUDE.md` 확인 후 `docs/workflow.md`
- 프로젝트 개요와 로컬 실행만 빠르게 볼 때: 루트 `README.md`

## 문서 관리 원칙

- 사용자용 API 상세는 `docs/api.md`에 둔다.
- 운영 절차와 배포 체크리스트는 `docs/deploy.md`에 둔다.
- 에이전트 내부 작업 규칙과 검증 하네스는 `docs/workflow.md`에 둔다.
- secret 값, 로컬 `.env` 값, 운영 credential은 어떤 문서에도 기록하지 않는다.

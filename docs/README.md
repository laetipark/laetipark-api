# LaetiPark API 문서

이 디렉터리는 사용자용 API 명세, 로컬 프런트엔드, 운영 절차, 개발 작업 하네스를 목적별로 분리해 관리한다. 프로젝트를 처음 실행할 때는 루트 [README](../README.md)부터 읽는다.

## 문서 구성

| 문서                            | 정본으로 다루는 내용                                     | 추천 독자                      |
| ------------------------------- | -------------------------------------------------------- | ------------------------------ |
| [API 명세](api.md)              | endpoint, 요청·응답, validation, 오류, llama-server 연동 | API 사용자, 백엔드 개발자      |
| [로컬 프런트엔드](frontend.md)  | Vite 실행, 환경 변수, proxy, 정적 빌드, 문제 해결        | 프런트엔드 개발자, 로컬 테스터 |
| [배포 및 운영](deploy.md)       | `.env`, migration, PM2, Nginx, health check, rollback    | 운영자                         |
| [개발 작업 하네스](workflow.md) | 변경 유형별 확인 범위, 검증 명령, 완료 기준              | 코드 에이전트, 기여자          |

저장소 루트의 문서는 다음 역할만 담당한다.

- [README](../README.md): 프로젝트 소개, 빠른 시작, 주요 명령
- [AGENTS.md](../AGENTS.md): 코드 에이전트 공통 원칙
- [CLAUDE.md](../CLAUDE.md): Claude 계열 도구 진입 규칙

## 목적별 읽는 순서

- 처음 실행: [README](../README.md) → [배포 및 운영](deploy.md)의 환경 변수와 migration 절차
- API 연동: [API 명세](api.md) → 필요 시 [로컬 프런트엔드](frontend.md)
- 로컬 UI 실행: [로컬 프런트엔드](frontend.md) → 요청 필드가 필요하면 [API 명세](api.md)
- 운영 배포: [배포 및 운영](deploy.md) → 장애가 upstream 관련이면 [API 명세](api.md#llama-server-전달-규칙)
- 코드 변경: [AGENTS.md](../AGENTS.md) 또는 [CLAUDE.md](../CLAUDE.md) → [개발 작업 하네스](workflow.md) → 변경 대상 정본 문서

## 문서 관리 원칙

- 같은 상세 규칙을 여러 문서에 복사하지 않고 정본 문서로 링크한다.
- 코드의 route, DTO validation, 환경 변수 기본값과 문서가 다르면 코드를 우선 확인하고 문서를 함께 수정한다.
- 공개 API 동작은 [API 명세](api.md), 운영 절차는 [배포 및 운영](deploy.md), 프런트엔드 실행은 [로컬 프런트엔드](frontend.md)에 둔다.
- 빠른 시작은 짧게 유지하고 상세한 설명은 `docs/`로 이동한다.
- secret, 실제 `.env` 값, 운영 credential, private endpoint는 문서에 기록하지 않는다.
- 명령 예시는 저장소 root에서 실행하는지 하위 디렉터리에서 실행하는지 명확히 표시한다.

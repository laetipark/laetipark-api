# LaetiPark API

![LaetiPark API — 대화와 이미지 입력을 연결하는 채팅 API](docs/assets/laetipark-api-banner.png)

LaetiPark 서비스의 블로그와 채팅 API입니다. BLEX에서 공개 글 목록을 가져오고, 채팅은 OpenAI 호환 `llama-server`의 `/v1/chat/completions` endpoint와 연동합니다. NestJS 11, TypeORM, MySQL을 사용하며 `frontend/`에는 로컬 확인용 React/Vite 채팅 클라이언트가 포함되어 있습니다.

## 문서 안내

| 문서                                 | 내용                                                         |
| ------------------------------------ | ------------------------------------------------------------ |
| [API 명세](docs/api.md)              | endpoint, 요청·응답, 검증 제한, 오류, llama-server 전달 규칙 |
| [로컬 프런트엔드](docs/frontend.md)  | Vite 실행, 환경 변수, 개발 proxy, 정적 빌드                  |
| [배포 및 운영](docs/deploy.md)       | 환경 준비, migration, PM2, Nginx, health check, 문제 해결    |
| [개발 작업 하네스](docs/workflow.md) | 변경 유형별 확인 파일, 검증 명령, 완료 체크리스트            |
| [문서 인덱스](docs/README.md)        | 문서별 책임과 읽는 순서                                      |

## 구성

- API 서버: NestJS, TypeScript, Express
- 데이터베이스: MySQL/MariaDB, TypeORM migration, `synchronize: false`
- 모델 연동: OpenAI 호환 `llama-server`
- 로컬 UI: React 19, Vite, Sass
- 운영 실행: PM2, 선택적으로 Nginx와 HTTPS

## 요구사항

- Node.js 활성 LTS와 npm
- MySQL 또는 MariaDB
- 채팅 요청을 처리할 OpenAI 호환 `llama-server`
- 운영 환경에서는 PM2와 Nginx 권장

## 빠른 시작

### 1. 설치

```bash
git clone https://github.com/laetipark/laetipark-api.git
cd laetipark-api
npm ci
```

### 2. 환경 변수

```bash
cp .env.example .env
```

다음 값은 반드시 운영 환경에 맞게 바꿉니다.

- `ALLOWED_ORIGINS`
- `LLAMA_BASE_URL`, `LLAMA_MODEL`
- `DB_HOST`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`

전체 변수와 기본값은 [.env.example](.env.example) 및 [배포 문서](docs/deploy.md#환경-변수)를 참고합니다. secret이나 실제 운영 credential은 저장소에 커밋하지 않습니다.

### 3. 빌드, migration, 실행

먼저 `DB_NAME`에 해당하는 schema가 존재해야 합니다.

```bash
npm run build
npm run migration:run
npm run start:dev
```

프로세스 확인:

```bash
curl http://localhost:3000/health
```

`GET /health`는 API 프로세스의 liveness만 확인합니다. DB와 llama-server 연결은 별도로 확인해야 합니다.

## 로컬 채팅 클라이언트

API 서버를 실행한 상태에서 별도 터미널을 사용합니다.

```bash
cp frontend/.env.example frontend/.env.development.local
npm --prefix frontend ci
npm run frontend:dev
```

기본 주소는 `http://localhost:5173`입니다. 개발 서버는 `/health`와 `/chat` 요청을 `VITE_API_PROXY_TARGET`으로 전달합니다. 자세한 설정은 [로컬 프런트엔드 문서](docs/frontend.md)를 참고합니다.

## API 빠른 확인

```bash
curl http://localhost:3000/blog/posts

curl -X POST http://localhost:3000/chat/messages \
  -H 'Content-Type: application/json' \
  -d '{"message":"안녕","enableThinking":false,"maxTokens":256}'
```

응답의 `conversationId`를 다음 요청에 전달하면 같은 대화를 이어갑니다. 모든 필드, 이미지 입력, legacy endpoint와 오류 형식은 [API 명세](docs/api.md)에 정리되어 있습니다.

## 주요 명령

| 명령                       | 용도                                     |
| -------------------------- | ---------------------------------------- |
| `npm run start:dev`        | API 개발 서버 실행                       |
| `npm run build`            | API TypeScript 빌드                      |
| `npm test`                 | Jest 테스트 실행                         |
| `npm run lint`             | API 소스 lint                            |
| `npm run migration:run`    | 빌드된 TypeORM migration 실행            |
| `npm run migration:revert` | 마지막 migration 되돌리기                |
| `npm run pm2:start`        | PM2로 API 시작 또는 환경 갱신            |
| `npm run frontend:dev`     | Vite 개발 서버 실행                      |
| `npm run frontend:build`   | 프런트엔드 typecheck 및 production build |

## 저장소 구조

```text
src/
  blog/                 BLEX 공개 글 목록 조회와 캐시
  chat/                 채팅 API, DTO, service, entity, spec
  config/               환경 변수 검증과 기본값
  database/             TypeORM 설정과 migration
  health/               liveness endpoint
frontend/               로컬 React/Vite 채팅 클라이언트
docs/                   API, 프런트엔드, 배포, 작업 문서
sql/                    참고용 초기 schema SQL
ecosystem.config.cjs    PM2 설정
start.sh                설치·빌드·migration·PM2 실행 보조 스크립트
```

운영 반영 전에는 [배포 체크리스트](docs/deploy.md#배포-체크리스트)를 확인합니다.

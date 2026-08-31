# LaetiPark API 배포 및 운영

이 문서는 Ubuntu 계열 서버에서 API를 배포하고 운영하는 절차의 정본이다. 공개 동작은 [API 명세](api.md), 개발 UI는 [로컬 프런트엔드](frontend.md)를 참고한다.

## 배포 구성

권장 요청 경로:

```text
클라이언트 → HTTPS/Nginx :443 → NestJS :3000 → llama-server
                                      └→ MySQL/MariaDB
```

Nginx/HTTPS 적용 전에는 점검 목적으로만 `3000/tcp`를 임시 공개할 수 있다. 적용 후에는 외부 `3000/tcp`를 닫고 loopback proxy만 사용한다.

## 사전 요구사항

- Node.js 활성 LTS와 npm
- MySQL 또는 MariaDB와 생성된 application schema
- PM2
- OpenAI 호환 `/v1/chat/completions`를 제공하는 `llama-server`
- 운영 도메인을 사용할 경우 DNS, Nginx, TLS certificate

## 환경 변수

`.env.example`을 복사하고 실제 값으로 바꾼다.

```bash
cp .env.example .env
```

### 필수 변수

| 변수              | 설명                                                |
| ----------------- | --------------------------------------------------- |
| `ALLOWED_ORIGINS` | 쉼표로 구분한 허용 browser origin 목록              |
| `LLAMA_BASE_URL`  | `/v1/chat/completions`를 제공하는 upstream base URL |
| `LLAMA_MODEL`     | 기본 모델명 또는 llama-server alias                 |
| `DB_HOST`         | DB host                                             |
| `DB_USER`         | DB 사용자                                           |
| `DB_PASSWORD`     | DB password                                         |
| `DB_NAME`         | 미리 생성된 application schema                      |

### 기본값이 있는 변수

| 변수                      | 기본값        | 설명                              |
| ------------------------- | ------------- | --------------------------------- |
| `NODE_ENV`                | `development` | 운영에서는 `production` 권장      |
| `PORT`                    | `3000`        | NestJS listen 포트                |
| `DB_PORT`                 | `3306`        | DB 포트                           |
| `LLAMA_TEMPERATURE`       | `0.7`         | 기본 temperature                  |
| `LLAMA_TOP_P`             | `0.8`         | 기본 top-p                        |
| `LLAMA_TOP_K`             | `20`          | upstream top-k                    |
| `LLAMA_MIN_P`             | `0`           | upstream min-p                    |
| `LLAMA_MAX_TOKENS`        | `256`         | 기본 출력 토큰, 공개 API 최대 512 |
| `LLAMA_FREQUENCY_PENALTY` | `0`           | frequency penalty                 |
| `LLAMA_PRESENCE_PENALTY`  | `1.5`         | presence penalty                  |
| `LLAMA_REPEAT_PENALTY`    | `1`           | repeat penalty                    |
| `LLAMA_ENABLE_THINKING`   | `false`       | 기본 thinking mode                |
| `LLAMA_TIMEOUT_MS`        | `120000`      | upstream timeout(ms)              |

`LLAMA_SYSTEM_PROMPT`, `LLAMA_REASONING_FORMAT`, `LLAMA_API_KEY`는 선택값이다. `LLAMA_REASONING_FORMAT`은 모델과 chat template이 요구할 때만 설정한다.

확인 원칙:

- `.env.local`이 있으면 `.env`보다 우선한다.
- secret과 실제 운영 credential은 Git에 커밋하지 않는다.
- `ALLOWED_ORIGINS`에는 path가 아닌 origin만 입력한다.
- Vision 사용 시 `LLAMA_BASE_URL`은 `--mmproj`를 로드한 서버를 가리켜야 한다.

## 최초 배포

```bash
git clone https://github.com/laetipark/laetipark-api.git
cd laetipark-api
cp .env.example .env
npm ci
npm run build
npm run migration:run
npm run pm2:start
pm2 save
```

호스트 재부팅 후 자동 시작은 서버당 한 번 설정한다.

```bash
pm2 startup systemd
```

`pm2 startup`이 출력하는 권한 상승 명령을 검토해 실행한 뒤 `pm2 save`를 다시 수행한다.

## 업데이트 배포

작업 트리가 깨끗하고 배포할 branch가 맞는지 먼저 확인한다.

```bash
git status --short --branch
git pull --ff-only
npm ci
npm run build
npm run migration:run
npm run pm2:start
pm2 save
```

배포 전 권장 검증:

```bash
npm test
npm run lint
npm run build
npm audit
```

`start.sh`는 저장소 위치로 이동한 뒤 `npm install`, build, migration, PM2 시작을 순서대로 실행하는 편의 스크립트다. 재현 가능한 배포에는 위의 `npm ci` 절차를 우선하고, `start.sh`는 `pm2 save`를 수행하지 않는다는 점에 유의한다.

## Migration

TypeORM CLI는 `src/database/data-source.ts`를 사용하지만 migration 파일은 `dist/database/migrations/`에서 읽는다. 따라서 항상 build 후 migration을 실행한다.

```bash
npm run build
npm run migration:run
```

원칙:

- `synchronize`는 항상 `false`로 유지한다.
- schema 변경은 `src/database/migrations/`의 migration으로 배포한다.
- `migration:revert`는 해당 migration의 `down` 동작과 데이터 손실 가능성을 검토한 뒤 실행한다.
- `sql/`은 참고 자료이며 운영 migration의 대체물이 아니다.

## PM2 운영

```bash
pm2 status
pm2 logs laetipark-api --lines 100
pm2 monit
```

`npm run pm2:start`는 `ecosystem.config.cjs`와 `--update-env`를 사용한다. `.env`를 변경한 배포에서는 반드시 프로세스 환경이 갱신됐는지 확인한다.

## Nginx 예시

Express request body 제한과 맞추기 위해 Nginx도 최소 30MB를 허용한다.

```nginx
server {
    listen 80;
    server_name api.laetipark.me;

    client_max_body_size 30m;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

설정 반영 전 `nginx -t`로 문법을 확인한다. TLS 적용 후에는 HTTPS health check를 사용하고 외부 `3000/tcp` 공개를 닫는다.

## Health 및 의존성 확인

API liveness:

```bash
curl http://localhost:3000/health
```

llama-server:

```bash
curl http://127.0.0.1:8082/v1/models
```

DB 연결:

```bash
mysqladmin ping -h 127.0.0.1 -P 3306 -u laetipark -p
```

위 주소와 계정은 `.env.example` 기준이다. 운영 `.env` 값이 다르면 실제 host, port, user로 바꿔 실행한다.

`/health` 성공만으로 DB와 llama-server가 정상임을 보장하지 않는다. 실제 채팅 요청까지 확인해야 전체 경로가 검증된다.

## 문제 해결

| 증상                               | 우선 확인할 항목                                                    |
| ---------------------------------- | ------------------------------------------------------------------- |
| 시작 즉시 missing environment 오류 | [필수 변수](#필수-변수), `.env.local`과 `.env` 우선순위             |
| DB connection 오류                 | schema 존재, host/port, 계정 권한, 방화벽, MySQL listen 주소        |
| `502` upstream 연결 오류           | `LLAMA_BASE_URL`, `/v1/models`, API 호스트에서 upstream까지의 route |
| `502` timeout                      | `LLAMA_TIMEOUT_MS`, 모델 로딩 상태, context·token 크기              |
| `image input is not supported`     | llama-server가 `--mmproj`로 실행됐는지 확인                         |
| parsing 오류가 차단됨              | 모델 alias, `--chat-template`, `LLAMA_REASONING_FORMAT` 조합        |
| 반복 응답이 차단됨                 | 모델 상태와 repeat/presence penalty 설정                            |
| 브라우저 CORS 오류                 | 정확한 scheme·host·port를 `ALLOWED_ORIGINS`에 추가                  |
| Nginx에서 큰 이미지 요청 실패      | `client_max_body_size 30m` 이상인지 확인                            |

## Rollback

애플리케이션 코드는 검증된 commit으로 되돌린 뒤 동일한 설치·빌드·PM2 절차를 수행한다. DB migration이 포함된 배포는 코드만 되돌리면 schema와 불일치할 수 있다. migration rollback은 자동으로 가정하지 말고 `down` 구현과 데이터 보존 여부를 먼저 검토한다.

## 배포 체크리스트

- 배포 branch와 commit 확인
- 작업 트리와 secret 파일 상태 확인
- Node.js, npm, PM2, DB, Nginx 상태 확인
- `.env` 필수값과 `ALLOWED_ORIGINS` 확인
- DB schema와 migration 계획 확인
- `LLAMA_BASE_URL/v1/models` 확인
- `npm ci`, test, lint, build, audit 완료
- migration 실행 완료
- PM2 환경 갱신과 `pm2 save` 완료
- 로컬 `/health`와 실제 채팅 요청 확인
- HTTPS 외부 확인
- Nginx 적용 후 외부 `3000/tcp` 차단

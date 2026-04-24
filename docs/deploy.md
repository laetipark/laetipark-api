# LaetiPark API 배포/운영

이 문서는 서버 배포와 운영 절차만 다룬다. 공개 API와 chat/llama-server 동작 설명은 `docs/api.md`, 에이전트 작업 하네스는 `docs/workflow.md`를 따른다.

## 1. 배포 전제

- Ubuntu 서버에 Node.js LTS, npm, PM2, MySQL/MariaDB가 설치되어 있어야 한다.
- DNS `api.laetipark.me` A record가 API 서버 IP를 가리켜야 한다.
- Nginx/HTTPS 적용 전까지는 임시로 `3000/tcp` 외부 접근을 허용할 수 있다.
- Nginx/HTTPS 적용 후에는 외부 `3000/tcp` 공개를 닫고 Nginx가 `127.0.0.1:3000`으로 proxy하도록 전환한다.

## 2. 환경 확인

- `.env`는 `.env.example`을 기준으로 준비한다.
- secret, DB password, API key는 문서나 코드에 기록하지 않는다.
- MySQL에 `DB_NAME` schema가 존재하는지 확인한다.
- DB 계정, CORS origin, `PORT`, `LLAMA_BASE_URL`, `LLAMA_MODEL` 값을 확인한다.
- API 서버에서 다음 명령으로 upstream 연결을 확인한다.

```bash
curl "$LLAMA_BASE_URL/v1/models"
```

Vision 입력을 운영하려면 `LLAMA_BASE_URL`이 `--mmproj`를 로드한 `llama-server`를 가리켜야 한다.

## 3. 빌드와 migration

```bash
npm ci
npm run build
npm run migration:run
```

TypeORM migration은 `src/database/data-source.ts` 설정을 사용한다. DB schema 변경이 포함된 배포에서는 build 후 migration 실행 가능성을 먼저 확인한다.

## 4. PM2 실행

```bash
npm run pm2:start
pm2 save
pm2 startup systemd
```

로그 확인:

```bash
pm2 status
pm2 logs laetipark-api --lines 100
pm2 monit
```

## 5. Health check

로컬 확인:

```bash
curl http://localhost:3000/health
```

Nginx/HTTPS 적용 전 외부 확인:

```bash
curl http://api.laetipark.me:3000/health
```

Nginx/HTTPS 적용 후에는 운영 도메인의 HTTPS health check를 확인하고, 외부 `3000/tcp` 공개를 닫는다.

## 6. 배포 체크리스트

- Node.js LTS, npm, PM2, MySQL/MariaDB 설치 확인
- DNS `api.laetipark.me` 연결 확인
- `.env` 준비와 secret 미노출 확인
- `LLAMA_BASE_URL` upstream `/v1/models` 확인
- MySQL `DB_NAME` schema 확인
- `npm ci && npm run build && npm run migration:run`
- `npm run pm2:start && pm2 save`
- `curl http://localhost:3000/health`
- 외부 health check 확인
- Nginx/HTTPS 적용 후 외부 `3000/tcp` 차단

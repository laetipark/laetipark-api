# LaetiPark API 배포 메모

## 1. 생성 명령어

```bash
npm i -g @nestjs/cli
nest new laetipark-api --package-manager npm
cd laetipark-api
npm i @nestjs/config class-validator class-transformer mysql2 @nestjs/typeorm typeorm dotenv cross-env
```

이 저장소는 NestJS API 전용 프로젝트다.

## 2. 실행

```bash
cp .env.example .env
npm ci
npm run build
npm run migration:run
npm run start:prod
```

헬스 체크:

```bash
curl http://localhost:3000/health
```

채팅 요청:

```bash
curl -X POST http://localhost:3000/chat/messages \
  -H "Content-Type: application/json" \
  -d "{\"message\":\"안녕\",\"enableThinking\":false,\"temperature\":0.7,\"topP\":0.8,\"maxTokens\":256}"
```

SM-N970 Termux `llama-server` 권장 실행:

```bash
pkill -f llama-server
termux-wake-lock
nohup ~/llama.cpp/build/bin/llama-server \
  -hf ggml-org/Qwen3-1.7B-GGUF:Q4_K_M \
  --alias laetipark-local \
  --jinja \
  --reasoning auto \
  --reasoning-format deepseek \
  --host 0.0.0.0 \
  --port 26421 \
  --threads 4 \
  --parallel 1 \
  --flash-attn on \
  --cache-type-k q4_0 \
  --cache-type-v q4_0 \
  -c 2048 \
  -n 256 \
  --temp 0.7 \
  --top-k 20 \
  --top-p 0.8 \
  --min-p 0 \
  --presence-penalty 1.5 \
  > ~/qwen.log 2>&1 &
```

## 3. PM2 실행 명령어

```bash
npm ci
npm run build
npm run migration:run
npm run pm2:start
pm2 save
pm2 startup systemd
```

로그:

```bash
pm2 status
pm2 logs laetipark-api --lines 100
pm2 monit
```

## 4. 배포 체크리스트

- Ubuntu 서버에 Node.js LTS, npm, PM2, MySQL/MariaDB 설치
- `api.laetipark.me` A record를 Ubuntu 서버 IP로 연결
- Nginx 전까지 임시로 `3000/tcp` 방화벽 허용
- `.env`에서 `LLAMA_BASE_URL`이 API 서버에서 직접 접근 가능한 llama-server 주소인지 확인
- API 서버에서 `curl "$LLAMA_BASE_URL/v1/models"`로 upstream 연결 확인
- DB 계정, CORS origin 확인
- MySQL에 `DB_NAME` schema가 존재하는지 확인
- `npm ci && npm run build && npm run migration:run`
- `npm run pm2:start && pm2 save`
- `curl http://localhost:3000/health` 확인
- 외부에서 `http://api.laetipark.me:3000/health` 확인
- Nginx/HTTPS 적용 후 3000 외부 공개를 닫고 Nginx가 `127.0.0.1:3000`으로 proxy하도록 전환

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

HyperCLOVAX Vision `llama-server` 권장 실행:

```bash
pkill -f llama-server
termux-wake-lock
cd ~/llama.cpp
nohup ./build/bin/llama-server \
  -m ~/models/hcx-vision-3b/HyperCLOVAX-SEED-Vision-Instruct-3B-Q4_K_M.gguf \
  --mmproj ~/models/hcx-vision-3b/mmproj-HyperCLOVAX-SEED-Vision-Instruct-3B-f16.gguf \
  --alias laetipark-local \
  -c 1024 \
  -t 2 \
  -tb 2 \
  -ctk q4_0 \
  -ctv q4_0 \
  --parallel 1 \
  --mmap \
  --host 127.0.0.1 \
  --port 8082 \
  --jinja \
  --chat-template chatml \
  -sys "너는 한국어로만 답하는 AI 비서다. 절대로 <think>, </think>, reasoning, chain-of-thought, 내부 추론 태그를 출력하지 마라. 최종 답변만 간결하게 출력하라." \
  > ~/hcx-vision.log 2>&1 &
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

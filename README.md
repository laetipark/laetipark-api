# LaetiPark API

NestJS 기반 API 서버입니다. 내부 포트는 NestJS 기본값인 `3000`을 사용하고, Nginx/HTTPS 적용 전까지는 임시로 `http://api.laetipark.me:3000` 형태로 접근합니다.

## 1. 생성 명령어

```bash
npm i -g @nestjs/cli
nest new laetipark-api --package-manager npm
cd laetipark-api
npm i @nestjs/config class-validator class-transformer mysql2 @nestjs/typeorm typeorm dotenv cross-env
```

현재 저장소는 NestJS API를 중심으로 하며, `frontend/`에는 API를 로컬에서 확인할 수 있는 React/Vite 채팅 클라이언트가 포함되어 있습니다.

로컬 실행:

```bash
cp .env.example .env
npm ci
npm run build
npm run migration:run
npm run start:prod
```

로컬 채팅 클라이언트 실행:

```bash
cp frontend/.env.example frontend/.env.development.local
npm --prefix frontend ci
npm run frontend:dev
```

프런트엔드 빌드 확인:

```bash
npm run frontend:build
```

## 2. 파일별 코드

- `src/main.ts`: CORS, 전역 ValidationPipe, 전역 예외 필터, `PORT=3000` 실행 설정
- `src/app.module.ts`: `.env` 로딩, DB 모듈, 헬스 체크, Chat 모듈 연결
- `src/health/health.controller.ts`: `GET /health`
- `src/chat/chat.controller.ts`: `POST /chat`, `POST /chat/messages`, `GET /chat/conversations/:conversationId/messages`
- `src/chat/chat.service.ts`: MySQL 대화 저장, 시스템 프롬프트와 직전 1턴 컨텍스트 조립, llama-server 요청, assistant 응답 저장
- `src/database/database.module.ts`: TypeORM MySQL 연결 설정
- `src/database/data-source.ts`: TypeORM CLI용 데이터소스
- `src/database/migrations/`: TypeORM 마이그레이션
- `ecosystem.config.cjs`: PM2 운영 실행 설정

채팅 요청 예시:

```bash
curl -X POST http://localhost:3000/chat/messages \
  -H "Content-Type: application/json" \
  -d "{\"message\":\"안녕\",\"enableThinking\":false,\"temperature\":0.7,\"topP\":0.8,\"maxTokens\":256}"
```

이미지 첨부 요청 예시:

```bash
curl -X POST http://localhost:3000/chat/messages \
  -H "Content-Type: application/json" \
  -d "{\"message\":\"이 이미지 설명해줘\",\"imageUrls\":[\"data:image/png;base64,BASE64_IMAGE\"]}"
```

`imageUrls`에는 `http(s)` 이미지 URL 또는 `data:image/png;base64,...` 같은 data URL을 최대 4개까지 전달할 수 있습니다. 같은 값은 `images` 배열의 `{ "url": "..." }`, `{ "dataUrl": "..." }`, 또는 `{ "base64": "...", "mimeType": "image/jpeg" }` 형태로도 전달할 수 있습니다. 웹 클라이언트가 함께 보내는 `{ "id": "...", "name": "..." }` 이미지 메타데이터는 허용하지만 llama-server 요청에는 포함하지 않습니다. 첨부 이미지는 llama-server 요청에만 포함하고 DB에는 텍스트 메시지만 저장합니다. 전체 요청 본문은 최대 30MB입니다.

시스템 프롬프트는 `.env`의 `LLAMA_SYSTEM_PROMPT`로 설정합니다. 이 값은 `llama-server`의 `/v1/chat/completions` 요청에서 대화 컨텍스트 앞에 `role: "system"` 메시지로 추가됩니다.

```env
LLAMA_BASE_URL=http://127.0.0.1:8082
LLAMA_SYSTEM_PROMPT='너는 한국어로만 답하는 AI 비서다. 절대로 <think>, </think>, reasoning, chain-of-thought, 내부 추론 태그를 출력하지 마라. 최종 답변만 간결하게 출력하라.'
LLAMA_MODEL=laetipark-local
LLAMA_TEMPERATURE=0.7
LLAMA_TOP_P=0.8
LLAMA_TOP_K=20
LLAMA_MIN_P=0
LLAMA_MAX_TOKENS=256
LLAMA_FREQUENCY_PENALTY=0
LLAMA_PRESENCE_PENALTY=1.5
LLAMA_REPEAT_PENALTY=1
LLAMA_ENABLE_THINKING=false
LLAMA_REASONING_FORMAT=
LLAMA_API_KEY=
```

`LLAMA_REASONING_FORMAT`은 사용하는 모델과 `llama-server` 설정이 해당 형식을 요구할 때만 지정합니다. 모델과 맞지 않는 reasoning 형식을 강제로 보내면 `Failed to parse input at pos ...` 같은 파싱 오류 문장이 assistant 응답으로 돌아올 수 있습니다.

DB의 `chat_messages` 테이블에 `role='system'` 메시지가 있으면 직전 user/assistant 1턴과 현재 user 메시지보다 앞쪽에 함께 전달됩니다. 일반 user/assistant 대화는 DB에 전체 저장하지만, `llama-server` 요청에는 직전 1턴만 컨텍스트로 사용합니다.

Vision 입력을 사용하려면 `llama-server` 실행 시 모델 파일과 함께 `--mmproj`를 반드시 지정해야 합니다. `image input is not supported`가 반환되면 실행 중인 서버가 mmproj 없이 올라왔거나, API의 `LLAMA_BASE_URL`이 mmproj를 로드한 서버가 아닌 다른 포트를 보고 있는지 확인합니다. 서버는 반복 패턴으로 판단되는 assistant 응답을 DB에 저장하지 않고 502 오류로 반환합니다.

Termux 실행 예시:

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

프론트에서 추가로 넘길 수 있는 공개 파라미터는 `enableThinking` 하나입니다. 기본값은 `false`이며, `true`일 때 백엔드는 `chat_template_kwargs.enable_thinking=true`를 `llama-server`에 전달합니다.

성공 응답 예시:

```json
{
  "conversationId": "uuid",
  "model": "laetipark-local",
  "latencyMs": 1840,
  "message": {
    "id": "uuid",
    "role": "assistant",
    "content": "안녕하세요.",
    "createdAt": "2026-04-21T00:00:00.000Z"
  }
}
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

로그 확인:

```bash
pm2 status
pm2 logs laetipark-api --lines 100
pm2 monit
```

## 4. 배포 체크리스트

- Ubuntu 서버에 Node.js LTS, npm, PM2, MySQL/MariaDB 설치
- DNS `api.laetipark.me` A record를 Ubuntu 서버 IP로 연결
- Nginx 전까지 임시로 `3000/tcp` 방화벽 허용
- `.env`에서 `LLAMA_BASE_URL`이 API 서버에서 직접 접근 가능한 llama-server 주소인지 확인
- API 서버에서 `curl "$LLAMA_BASE_URL/v1/models"`로 upstream 연결 확인
- DB 계정, CORS origin 확인
- MySQL에 `DB_NAME` schema가 존재하는지 확인
- `npm ci && npm run build && npm run migration:run`
- `npm run pm2:start && pm2 save`
- `curl http://localhost:3000/health` 확인
- 외부에서 `http://api.laetipark.me:3000/health` 확인
- Nginx/HTTPS 적용 후 3000 외부 공개를 닫고, Nginx가 `127.0.0.1:3000`으로 proxy하도록 전환

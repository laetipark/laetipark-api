# LaetiPark API

NestJS 기반 API 서버입니다. 내부 포트는 NestJS 기본값인 `3000`을 사용하고, Nginx/HTTPS 적용 전까지는 임시로 `http://api.laetipark.me:3000` 형태로 접근합니다.

## 1. 생성 명령어

```bash
npm i -g @nestjs/cli
nest new laetipark-api --package-manager npm
cd laetipark-api
npm i @nestjs/config class-validator class-transformer mysql2 @nestjs/typeorm typeorm dotenv cross-env
```

현재 저장소는 NestJS API 전용 프로젝트입니다.

로컬 실행:

```bash
cp .env.example .env
npm ci
npm run build
npm run migration:run
npm run start:prod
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
LLAMA_SYSTEM_PROMPT='너는 LaetiPark의 한국어 개인 비서다. 사용자가 한국어로 질문하면 반드시 자연스러운 한국어로 답한다. 사용자가 다른 언어로 답변하라고 명시하면 그 언어로 답한다. 코드, 명령어, 파일 경로, API 필드명은 원문을 유지한다. 답변은 짧고 정확하게 작성하고, 모르는 내용은 추측하지 말고 확인이 필요하다고 말한다. 내부 추론이나 <think> 태그는 출력하지 않는다.'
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

SM-N970 8GB RAM 기준 기본 모델은 `ggml-org/Qwen3-1.7B-GGUF:Q4_K_M`을 권장합니다. `llama-server`에는 `--alias laetipark-local`을 지정하고, 백엔드는 `LLAMA_MODEL=laetipark-local`로 호출합니다. 안정성이 더 중요하면 fallback으로 `Qwen/Qwen2.5-1.5B-Instruct-GGUF:Q4_K_M`을 사용할 수 있습니다. 서버는 반복 패턴으로 판단되는 assistant 응답을 DB에 저장하지 않고 502 오류로 반환합니다.

Termux 실행 예시:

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

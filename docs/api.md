# LaetiPark API 공개 API

이 문서는 공개 API와 chat/llama-server 연동 조건을 정리한다. 배포와 PM2 운영 절차는 `docs/deploy.md`, 에이전트 작업 하네스는 `docs/workflow.md`를 따른다.

## 기본 정보

- 내부 API 포트는 기본값 `3000`을 사용한다.
- 로컬 기본 주소는 `http://localhost:3000`이다.
- Nginx/HTTPS 적용 전 임시 외부 주소는 `http://api.laetipark.me:3000` 형태를 사용한다.

## Endpoint

- `GET /health`: API health check
- `POST /chat`: chat message 전송 호환 endpoint
- `POST /chat/messages`: chat message 전송
- `GET /chat/conversations/:conversationId/messages`: conversation message 조회

## Chat 요청 예시

```bash
curl -X POST http://localhost:3000/chat/messages \
  -H "Content-Type: application/json" \
  -d "{\"message\":\"안녕\",\"enableThinking\":false,\"temperature\":0.7,\"topP\":0.8,\"maxTokens\":256}"
```

프론트에서 추가로 넘길 수 있는 공개 파라미터는 `enableThinking`이다. 기본값은 `false`이며, `true`일 때 백엔드는 `chat_template_kwargs.enable_thinking=true`를 `llama-server`에 전달한다.

## Image input

```bash
curl -X POST http://localhost:3000/chat/messages \
  -H "Content-Type: application/json" \
  -d "{\"message\":\"이 이미지 설명해줘\",\"imageUrls\":[\"data:image/png;base64,BASE64_IMAGE\"]}"
```

- `imageUrls`에는 `http(s)` 이미지 URL 또는 `data:image/png;base64,...` 같은 data URL을 최대 4개까지 전달할 수 있다.
- 같은 값은 `images` 배열의 `{ "url": "..." }`, `{ "dataUrl": "..." }`, 또는 `{ "base64": "...", "mimeType": "image/jpeg" }` 형태로도 전달할 수 있다.
- 웹 클라이언트가 함께 보내는 `{ "id": "...", "name": "..." }` 이미지 메타데이터는 허용하지만 llama-server 요청에는 포함하지 않는다.
- 첨부 이미지는 llama-server 요청에만 포함하고 DB에는 텍스트 메시지만 저장한다.
- 전체 요청 본문은 최대 30MB다.

Vision 입력을 사용하려면 `llama-server` 실행 시 모델 파일과 함께 `--mmproj`를 지정해야 한다. `image input is not supported`가 반환되면 실행 중인 서버가 mmproj 없이 올라왔거나, API의 `LLAMA_BASE_URL`이 mmproj를 로드한 서버가 아닌 다른 포트를 보고 있는지 확인한다.

## llama-server 연동

- 시스템 프롬프트는 `.env`의 `LLAMA_SYSTEM_PROMPT`로 설정한다.
- 시스템 프롬프트는 `/v1/chat/completions` 요청에서 대화 컨텍스트 앞에 `role: "system"` 메시지로 추가된다.
- `LLAMA_REASONING_FORMAT`은 사용하는 모델과 `llama-server` 설정이 해당 형식을 요구할 때만 지정한다.
- 모델과 맞지 않는 reasoning 형식을 강제로 보내면 `Failed to parse input at pos ...` 같은 파싱 오류 문장이 assistant 응답으로 돌아올 수 있다.
- DB의 `chat_messages` 테이블에 `role='system'` 메시지가 있으면 직전 user/assistant 1턴과 현재 user 메시지보다 앞쪽에 함께 전달된다.
- 일반 user/assistant 대화는 DB에 전체 저장하지만, `llama-server` 요청에는 직전 1턴만 컨텍스트로 사용한다.
- 반복 패턴으로 판단되는 assistant 응답은 DB에 저장하지 않고 502 오류로 반환한다.

주요 설정 키:

```env
LLAMA_BASE_URL=http://127.0.0.1:8082
LLAMA_MODEL=laetipark-local
LLAMA_SYSTEM_PROMPT='너는 한국어로만 답하는 AI 비서다.'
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

## 성공 응답 예시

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

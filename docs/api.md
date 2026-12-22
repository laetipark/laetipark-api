# LaetiPark API 명세

이 문서는 공개 HTTP API와 `llama-server` 전달 규칙의 정본이다. 운영 설정은 [배포 및 운영](deploy.md), 브라우저 클라이언트는 [로컬 프런트엔드](frontend.md)를 참고한다.

## 기본 정보

- 로컬 기본 주소: `http://localhost:3000`
- 운영 권장 주소: Nginx와 HTTPS가 적용된 `https://api.laetipark.me`
- 요청·응답 형식: JSON
- 최대 request body: 30MB
- CORS 허용 origin: `ALLOWED_ORIGINS`의 쉼표 구분 목록
- DTO에 정의되지 않은 요청 필드는 `400 Bad Request`로 거부된다.

## Endpoint 요약

| Method | Path                                           | 설명                                      |
| ------ | ---------------------------------------------- | ----------------------------------------- |
| `GET`  | `/health`                                      | API 프로세스 liveness 확인                |
| `GET`  | `/blog/posts`                                  | BLEX 공개 글 목록 조회                     |
| `POST` | `/chat/messages`                               | 대화를 생성하거나 기존 대화에 메시지 전송 |
| `GET`  | `/chat/conversations/:conversationId/messages` | 저장된 대화 메시지 조회                   |
| `POST` | `/chat`                                        | 이전 클라이언트 호환용 메시지 전송        |

## Health check

```bash
curl http://localhost:3000/health
```

```json
{
  "status": "ok",
  "uptime": 123.45,
  "timestamp": "2026-08-31T12:00:00.000Z"
}
```

이 endpoint는 프로세스가 응답하는지만 확인한다. DB query나 `llama-server` 연결은 검사하지 않는다.

## 블로그 글 목록

`GET /blog/posts`는 인증이나 요청 매개변수 없이 [@laetipark의 BLEX 공개 글](https://blex.me/@laetipark/posts)을 원본 목록 순서대로 반환한다.

```bash
curl http://localhost:3000/blog/posts
```

응답 예시는 글 한 건만 발췌했다.

```json
{
  "posts": [
    {
      "title": "구글 SEO(검색엔진 최적화) 개념 정리",
      "url": "https://blex.me/@laetipark/구글-seo검색엔진-최적화에-대한-정리",
      "summary": "구글 SEO 작업이 웹을 이용한 서비스에 필요한 이유와 SEO 작업의 요소에 대하여 정리해보았다.",
      "imageUrl": "https://blex.me/resources/media/images/title/2025/2/19/laetipark/13_ZiPiUYRc.jpg",
      "publishedAt": "2025-02-19T04:39:03.461Z",
      "readTime": 7
    }
  ]
}
```

- `url`과 `imageUrl`은 BLEX의 절대 주소다. 실제 응답에서는 한글 경로가 URL 인코딩된다.
- `publishedAt`은 UTC 기준 ISO 8601 시각이며 `readTime`은 예상 읽기 시간(분)이다. 이미지나 읽기 시간이 없으면 `null`, 요약이 없으면 빈 문자열을 반환한다. 공개 글이 없으면 `posts`는 빈 배열이다.
- 서버는 BLEX 공개 목록 HTML의 `#blex-author-page-data` JSON을 읽는다. 동시에 들어온 요청은 한 번의 수집 결과를 공유하며, 전체 목록은 각 API 프로세스의 메모리에 15분간 캐시한다.
- 전체 수집 시간은 10초, 최대 페이지 수는 20으로 제한한다. 한도를 넘거나 BLEX 요청 또는 응답 검증이 실패하면 부분 목록을 저장하지 않고 `502`를 반환한다.

## 메시지 전송

### 요청

`POST /chat/messages`

| 필드              | 타입        | 필수   | 제한·기본값                                                  |
| ----------------- | ----------- | ------ | ------------------------------------------------------------ |
| `message`         | string      | 예     | 최대 8,000자, 공백만 입력하면 `400`                          |
| `conversationId`  | UUID string | 아니요 | 생략하면 새 대화 생성, 전달하면 기존 대화 이어가기           |
| `clientSessionId` | string      | 아니요 | 최대 128자, 새 대화에 저장                                   |
| `clientNickname`  | string      | 아니요 | 최대 80자, 앞뒤 공백 제거, 기존 대화에서는 값이 바뀔 때 갱신 |
| `model`           | string      | 아니요 | 최대 180자, 기본값 `LLAMA_MODEL`                             |
| `temperature`     | number      | 아니요 | `0`~`2`, 기본값 `LLAMA_TEMPERATURE`                          |
| `topP`            | number      | 아니요 | `0`~`1`, 기본값 `LLAMA_TOP_P`                                |
| `maxTokens`       | integer     | 아니요 | `32`~`512`, 기본값 `LLAMA_MAX_TOKENS`                        |
| `enableThinking`  | boolean     | 아니요 | 기본값 `LLAMA_ENABLE_THINKING`                               |
| `imageUrls`       | string[]    | 아니요 | 최대 4개, 각 문자열 최대 12,000,000자                        |
| `images`          | object[]    | 아니요 | 최대 4개, 아래 이미지 객체 형식 사용                         |

`imageUrls`와 `images`를 함께 사용하면 정규화한 전체 이미지 수가 4개를 넘을 수 없다.

```bash
curl -X POST http://localhost:3000/chat/messages \
  -H 'Content-Type: application/json' \
  -d '{
    "message": "안녕",
    "clientSessionId": "browser-session-01",
    "clientNickname": "laeti",
    "temperature": 0.7,
    "topP": 0.8,
    "maxTokens": 256,
    "enableThinking": false
  }'
```

### 대화 이어가기

첫 응답의 `conversationId`를 다음 요청에 전달한다.

```bash
curl -X POST http://localhost:3000/chat/messages \
  -H 'Content-Type: application/json' \
  -d '{
    "conversationId": "11111111-1111-4111-8111-111111111111",
    "message": "방금 답변을 한 문장으로 요약해줘"
  }'
```

존재하지 않는 `conversationId`는 `404 Not Found`를 반환한다.

### 이미지 입력

지원하는 입력은 다음과 같다.

- `http://` 또는 `https://` 이미지 URL
- `data:image/png;base64,...`
- `data:image/jpeg;base64,...` 또는 `data:image/jpg;base64,...`
- `data:image/webp;base64,...`
- `data:image/gif;base64,...`

간단한 배열 형식:

```json
{
  "message": "이 이미지를 설명해줘",
  "imageUrls": ["https://example.com/image.png"]
}
```

객체 형식:

```json
{
  "message": "이 이미지를 설명해줘",
  "images": [
    {
      "name": "sample.png",
      "dataUrl": "data:image/png;base64,BASE64_IMAGE"
    }
  ]
}
```

`images`의 각 항목은 다음 조합 중 하나를 사용한다.

- `url`
- `dataUrl`
- `base64`와 `mimeType`

`id`와 `name`은 최대 길이 검증만 수행하며 `llama-server` 요청에는 포함하지 않는다. 이미지는 현재 user 메시지의 모델 요청에만 첨부되고 DB에는 텍스트 `message`만 저장된다. Vision 입력에는 `--mmproj`를 로드한 `llama-server`가 필요하다.

### 성공 응답

```json
{
  "conversationId": "11111111-1111-4111-8111-111111111111",
  "model": "laetipark-local",
  "latencyMs": 1840,
  "message": {
    "id": "22222222-2222-4222-8222-222222222222",
    "role": "assistant",
    "content": "안녕하세요.",
    "createdAt": "2026-08-31T12:00:00.000Z"
  }
}
```

사용자 메시지는 upstream 요청 전에 저장된다. `llama-server` 호출이 실패하거나 응답이 차단되면 assistant 메시지는 저장하지 않는다.

## 대화 메시지 조회

`GET /chat/conversations/:conversationId/messages`

```bash
curl http://localhost:3000/chat/conversations/11111111-1111-4111-8111-111111111111/messages
```

```json
{
  "conversationId": "11111111-1111-4111-8111-111111111111",
  "model": "laetipark-local",
  "messages": [
    {
      "id": "33333333-3333-4333-8333-333333333333",
      "role": "user",
      "content": "안녕",
      "model": "laetipark-local",
      "latencyMs": null,
      "finishReason": null,
      "createdAt": "2026-08-31T11:59:58.000Z"
    }
  ]
}
```

메시지는 생성 시각과 내부 ID의 오름차순으로 반환한다.

## Legacy endpoint

`POST /chat`은 이전 클라이언트 호환용이며 요청마다 새 대화를 만든다.

| 필드                  | 타입   | 설명                                          |
| --------------------- | ------ | --------------------------------------------- |
| `message`             | string | 필수, 최대 8,000자                            |
| `clientNickname`      | string | 선택, 최대 80자                               |
| `history`             | array  | 선택, 유효한 `role`과 string `content`만 사용 |
| `imageUrls`, `images` | array  | 이미지 규칙은 `/chat/messages`와 동일         |

`history`에서는 모든 system 메시지와 최근 non-system 메시지 최대 2개를 현재 user 메시지 앞에 전달한다. 모델과 sampling 값은 서버의 `LLAMA_*` 설정을 사용한다.

응답은 호환 필드와 표준 응답을 함께 제공한다.

```json
{
  "reply": "안녕하세요.",
  "message": "안녕하세요.",
  "data": {
    "conversationId": "11111111-1111-4111-8111-111111111111",
    "model": "laetipark-local",
    "latencyMs": 1840,
    "message": {
      "id": "22222222-2222-4222-8222-222222222222",
      "role": "assistant",
      "content": "안녕하세요.",
      "createdAt": "2026-08-31T12:00:00.000Z"
    }
  }
}
```

## 오류 응답

모든 처리 오류는 다음 envelope를 사용한다.

```json
{
  "success": false,
  "statusCode": 400,
  "message": "메시지를 입력해주세요.",
  "path": "/chat/messages",
  "timestamp": "2026-08-31T12:00:00.000Z"
}
```

`message`는 string 또는 validation 메시지 배열일 수 있다.

| 상태  | 대표 원인                                                                   |
| ----- | --------------------------------------------------------------------------- |
| `400` | DTO validation 실패, 빈 메시지, 잘못된 이미지, 이미지 4개 초과              |
| `404` | 존재하지 않는 `conversationId`                                              |
| `502` | upstream 연결·timeout·JSON 오류, 빈 응답, 모델 parsing 오류, 반복 응답 차단 |
| `500` | 분류되지 않은 서버 내부 오류                                                |

## 대화 컨텍스트와 저장 범위

- `.env`의 `LLAMA_SYSTEM_PROMPT`가 있으면 모델 요청의 첫 system 메시지로 추가한다.
- DB에 저장된 system 메시지는 설정 system prompt 뒤에 모두 전달한다.
- 일반 user/assistant 메시지는 현재 user 메시지를 포함해 최근 3개만 모델 컨텍스트로 사용한다.
- 전체 대화 기록은 DB에 유지하며 조회 endpoint에서는 모두 반환한다.
- `<think>...</think>` 내용은 assistant 응답에서 제거한다.
- parsing 오류 문장이나 반복·퇴행 패턴으로 판단된 assistant 응답은 `502`로 거부하고 저장하지 않는다.

## llama-server 전달 규칙

요청별 값과 환경 변수의 우선순위는 다음과 같다.

| llama-server 필드                      | API 요청 필드    | 환경 변수 fallback                                  |
| -------------------------------------- | ---------------- | --------------------------------------------------- |
| `model`                                | `model`          | `LLAMA_MODEL`                                       |
| `temperature`                          | `temperature`    | `LLAMA_TEMPERATURE`                                 |
| `top_p`                                | `topP`           | `LLAMA_TOP_P`                                       |
| `max_tokens`                           | `maxTokens`      | `LLAMA_MAX_TOKENS`                                  |
| `chat_template_kwargs.enable_thinking` | `enableThinking` | `LLAMA_ENABLE_THINKING`                             |
| `top_k`                                | 없음             | `LLAMA_TOP_K`                                       |
| `min_p`                                | 없음             | `LLAMA_MIN_P`                                       |
| `frequency_penalty`                    | 없음             | `LLAMA_FREQUENCY_PENALTY`                           |
| `presence_penalty`                     | 없음             | `LLAMA_PRESENCE_PENALTY`                            |
| `repeat_penalty`                       | 없음             | `LLAMA_REPEAT_PENALTY`                              |
| `reasoning_format`                     | 없음             | `LLAMA_REASONING_FORMAT`이 비어 있지 않을 때만 전달 |

추가 동작:

- 요청 URL: `${LLAMA_BASE_URL}/v1/chat/completions`
- timeout: `LLAMA_TIMEOUT_MS`, 기본 120,000ms
- Authorization: `Bearer ${LLAMA_API_KEY}`; 값이 비어 있으면 `Bearer no-key`
- streaming: 지원하지 않으며 `stream: false`로 고정

`LLAMA_REASONING_FORMAT`은 모델과 채팅 템플릿이 요구할 때만 설정한다. 잘못된 값을 강제하면 `Failed to parse input at pos ...` 형태의 응답이 발생할 수 있다.

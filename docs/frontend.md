# 로컬 채팅 프런트엔드

`frontend/`는 LaetiPark API를 브라우저에서 확인하기 위한 React/Vite 클라이언트다. API 서버와 별도의 npm package 및 lockfile을 사용한다.

## 기능 범위

- `GET /health` 연결 상태 확인
- `POST /chat/messages` 메시지 전송
- 브라우저별 `clientSessionId`를 `localStorage`에 저장
- 응답의 `conversationId`를 메모리에 유지해 대화 이어가기
- 요청 중단과 현재 화면 대화 초기화
- 모델, temperature, max tokens 조정

이미지 첨부와 서버에 저장된 과거 대화 불러오기는 현재 UI에서 제공하지 않는다.

## 개발 실행

저장소 root에서 API 서버를 먼저 실행한다.

```bash
npm run start:dev
```

다른 터미널에서 프런트엔드 의존성과 로컬 환경을 준비한다.

```bash
cp frontend/.env.example frontend/.env.development.local
npm --prefix frontend ci
npm run frontend:dev
```

기본 주소는 `http://localhost:5173`이다. 개발 모드에서 브라우저 요청은 다음 순서로 흐른다.

```text
브라우저 → Vite :5173 → /health, /chat proxy → NestJS API :3000
```

## 환경 변수

| 변수                    | 기본값                  | 설명                                                         |
| ----------------------- | ----------------------- | ------------------------------------------------------------ |
| `VITE_API_PROXY_TARGET` | `http://localhost:3000` | 개발 서버가 `/health`, `/chat`을 전달할 API 주소             |
| `VITE_API_BASE_URL`     | 빈 값                   | 설정하면 proxy 대신 이 주소로 직접 API 호출                  |
| `VITE_LLAMA_MODEL`      | UI 내부 fallback        | 요청의 `model`; API의 `LLAMA_MODEL` alias와 맞추는 것을 권장 |
| `VITE_PORT`             | `5173`                  | Vite dev 및 preview 포트                                     |

`VITE_*` 값은 브라우저 번들에 공개될 수 있다. API key, DB password, token 같은 secret을 넣지 않는다.

개발 proxy를 사용할 때는 `VITE_API_BASE_URL`을 비워 둔다. 정적 배포에서만 실제 API 주소를 빌드 환경에 주입한다.

## API 계약

프런트엔드는 다음 값을 전송한다.

```json
{
  "conversationId": "기존 대화가 있을 때만 전달",
  "clientSessionId": "브라우저별 UUID",
  "message": "사용자 입력",
  "model": "화면에서 선택한 모델",
  "temperature": 0.7,
  "maxTokens": 512
}
```

- `maxTokens` 허용 범위는 API와 동일하게 `32`~`512`다.
- API base URL 끝의 `/`는 자동으로 제거한다.
- JSON 오류 envelope의 `message`가 배열이면 쉼표로 합쳐 화면에 표시한다.
- 상세한 validation과 응답 형식은 [API 명세](api.md)를 따른다.

## Production build

정적 호스팅이 API를 직접 호출하도록 base URL을 설정한 뒤 빌드한다.

```bash
VITE_API_BASE_URL=https://api.laetipark.me npm run frontend:build
```

산출물은 `frontend/dist/`에 생성된다. 로컬 preview:

```bash
npm --prefix frontend run preview
```

정적 사이트의 origin이 API `.env`의 `ALLOWED_ORIGINS`에 포함되어 있어야 한다.

## 검증

```bash
npm run frontend:build
npm --prefix frontend audit
```

`frontend:build`는 `tsc --noEmit`과 Vite production build를 순서대로 실행한다.

## 문제 해결

| 증상                                    | 확인할 항목                                                                 |
| --------------------------------------- | --------------------------------------------------------------------------- |
| 계속 오프라인으로 표시                  | API의 `curl http://localhost:3000/health`, `VITE_API_PROXY_TARGET`          |
| 개발 proxy를 타지 않음                  | `.env.development.local`의 `VITE_API_BASE_URL`이 비어 있는지 확인           |
| 브라우저 CORS 오류                      | 직접 호출 중인지 확인하고 API `ALLOWED_ORIGINS`에 프런트 origin 추가        |
| `400 Bad Request`                       | `maxTokens` 범위, 모델명, DTO에 없는 필드 여부 확인                         |
| 첫 메시지는 되지만 대화가 이어지지 않음 | 응답의 `conversationId`와 브라우저 console의 요청 payload 확인              |
| 빌드가 실행 파일 권한으로 실패          | `frontend/node_modules`를 수정하지 말고 `npm --prefix frontend ci`로 재설치 |

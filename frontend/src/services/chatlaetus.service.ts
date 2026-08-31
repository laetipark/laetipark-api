export type ChatRole = 'system' | 'user' | 'assistant';

export interface ChatMessage {
  id?: string;
  role: ChatRole;
  content: string;
  createdAt: string;
}

export interface SendChatMessageRequest {
  conversationId?: string;
  clientSessionId?: string;
  message: string;
  model?: string;
  temperature: number;
  maxTokens: number;
}

export interface SendChatMessageResponse {
  conversationId: string;
  model: string;
  latencyMs: number;
  message: ChatMessage;
}

export interface HealthResponse {
  status: 'ok';
  uptime: number;
  timestamp: string;
}

interface ErrorResponse {
  message?: string | string[];
  error?: string;
}

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL?.trim().replace(/\/+$/, '') ?? '';

const getApiUrl = (path: string) => `${apiBaseUrl}${path}`;

const parseJsonResponse = async <T>(response: Response): Promise<T> => {
  const contentType = response.headers.get('content-type') ?? '';
  const payload = contentType.includes('application/json') ? await response.json() : await response.text();

  if (!response.ok) {
    const errorPayload = payload as ErrorResponse;
    const message = typeof payload === 'string' ? payload : errorPayload.message ?? errorPayload.error;

    throw new Error(Array.isArray(message) ? message.join(', ') : message || `요청 실패: HTTP ${response.status}`);
  }

  return payload as T;
};

export class ChatlaetusService {
  static getHealth = async (signal?: AbortSignal): Promise<HealthResponse> => {
    const response = await fetch(getApiUrl('/health'), {
      method: 'GET',
      headers: {
        Accept: 'application/json'
      },
      signal
    });

    return parseJsonResponse<HealthResponse>(response);
  };

  static sendMessage = async (request: SendChatMessageRequest, signal?: AbortSignal): Promise<SendChatMessageResponse> => {
    const response = await fetch(getApiUrl('/chat/messages'), {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(request),
      signal
    });

    return parseJsonResponse<SendChatMessageResponse>(response);
  };
}

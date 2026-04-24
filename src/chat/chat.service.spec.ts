import { BadGatewayException, Logger, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Repository } from 'typeorm';
import { ChatService } from './chat.service';
import { ChatConversation } from './entities/chat-conversation.entity';
import { ChatMessage } from './entities/chat-message.entity';

describe('ChatService', () => {
  let service: ChatService;
  let conversationRepository: {
    create: jest.Mock;
    findOne: jest.Mock;
    save: jest.Mock;
  };
  let messageRepository: {
    create: jest.Mock;
    find: jest.Mock;
    save: jest.Mock;
  };
  let configService: {
    get: jest.Mock;
    getOrThrow: jest.Mock;
  };

  const createdAt = new Date('2026-04-22T00:00:00.000Z');

  const mockFetchResponse = (payload: unknown, ok = true): Response =>
    ({
      ok,
      status: ok ? 200 : 500,
      text: jest.fn().mockResolvedValue(JSON.stringify(payload))
    }) as unknown as Response;

  const mockConversationLookup = () => {
    conversationRepository.findOne.mockImplementation(async ({ where }) => {
      const publicId = (where as { publicId: string }).publicId;

      return {
        id: 10,
        publicId,
        model: 'test-model'
      } as ChatConversation;
    });
  };

  const mockRecentPromptHistory = (content = '안녕') => {
    messageRepository.find.mockResolvedValueOnce([]).mockResolvedValueOnce([
      {
        id: 1,
        publicId: 'user-message-id',
        conversationId: 10,
        role: 'user',
        content,
        model: 'test-model',
        latencyMs: null,
        finishReason: null,
        rawResponse: null,
        createdAt
      } as ChatMessage
    ]);
  };

  const mockSuccessfulLlamaFetch = (content = '안녕하세요.') =>
    jest.spyOn(global, 'fetch').mockResolvedValue(
      mockFetchResponse({
        choices: [
          {
            finish_reason: 'stop',
            message: {
              role: 'assistant',
              content
            }
          }
        ]
      })
    );

  beforeEach(() => {
    conversationRepository = {
      create: jest.fn((entity) => entity as ChatConversation),
      findOne: jest.fn(),
      save: jest.fn(async (entity) => entity as ChatConversation)
    };
    messageRepository = {
      create: jest.fn((entity) => entity as ChatMessage),
      find: jest.fn(),
      save: jest.fn(async (entity) => ({
        ...entity,
        id: 1,
        createdAt
      }) as ChatMessage)
    };
    configService = {
      get: jest.fn((_key: string, fallback?: unknown) => fallback),
      getOrThrow: jest.fn((key: string) => {
        if (key === 'LLAMA_MODEL') {
          return 'test-model';
        }

        if (key === 'LLAMA_BASE_URL') {
          return 'http://llama.local';
        }

        throw new Error(`Unexpected config key: ${key}`);
      })
    };

    service = new ChatService(
      conversationRepository as unknown as Repository<ChatConversation>,
      messageRepository as unknown as Repository<ChatMessage>,
      configService as unknown as ConfigService
    );
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('creates a conversation and saves user and assistant messages through repositories', async () => {
    conversationRepository.findOne.mockImplementation(async ({ where }) => {
      const publicId = (where as { publicId: string }).publicId;

      return {
        id: 10,
        publicId,
        model: 'test-model'
      } as ChatConversation;
    });
    messageRepository.find.mockResolvedValueOnce([]).mockResolvedValueOnce([
      {
        id: 1,
        publicId: 'user-message-id',
        conversationId: 10,
        role: 'user',
        content: '안녕',
        model: 'test-model',
        latencyMs: null,
        finishReason: null,
        rawResponse: null,
        createdAt
      } as ChatMessage
    ]);
    const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue(
      mockFetchResponse({
        choices: [
          {
            finish_reason: 'stop',
            message: {
              role: 'assistant',
              content: '안녕하세요.'
            }
          }
        ]
      })
    );

    const result = await service.sendMessage({ message: ' 안녕 ', clientNickname: ' 라에티 ' });
    const fetchBody = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body)) as {
      temperature: number;
      top_p: number;
      top_k: number;
      min_p: number;
      max_tokens: number;
      frequency_penalty: number;
      presence_penalty: number;
      repeat_penalty: number;
      reasoning_format?: string;
      chat_template_kwargs?: {
        enable_thinking: boolean;
      };
    };

    expect(conversationRepository.save).toHaveBeenCalledWith(
      expect.objectContaining({
        clientSessionId: null,
        clientNickname: '라에티',
        model: 'test-model',
        title: '안녕'
      })
    );
    expect(messageRepository.save).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        conversationId: 10,
        role: 'user',
        content: '안녕'
      })
    );
    expect(messageRepository.save).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        conversationId: 10,
        role: 'assistant',
        content: '안녕하세요.',
        finishReason: 'stop'
      })
    );
    expect(result).toMatchObject({
      conversationId: expect.any(String),
      model: 'test-model',
      message: {
        role: 'assistant',
        content: '안녕하세요.',
        createdAt: '2026-04-22T00:00:00.000Z'
      }
    });
    expect(fetchBody).toMatchObject({
      temperature: 0.7,
      top_p: 0.8,
      top_k: 20,
      min_p: 0,
      max_tokens: 256,
      frequency_penalty: 0,
      presence_penalty: 1.5,
      repeat_penalty: 1
    });
    expect(fetchBody.reasoning_format).toBeUndefined();
    expect(fetchBody.chat_template_kwargs).toBeUndefined();
    expect(fetchMock).toHaveBeenCalledWith(
      'http://llama.local/v1/chat/completions',
      expect.objectContaining({
        headers: expect.objectContaining({
          Authorization: 'Bearer no-key'
        })
      })
    );
  });

  it('passes request-level thinking mode to llama-server chat template kwargs', async () => {
    mockConversationLookup();
    mockRecentPromptHistory();
    const fetchMock = mockSuccessfulLlamaFetch();

    await service.sendMessage({
      message: '안녕',
      enableThinking: true
    });
    const fetchBody = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body)) as {
      chat_template_kwargs: {
        enable_thinking: boolean;
      };
    };

    expect(fetchBody.chat_template_kwargs).toEqual({
      enable_thinking: true
    });
  });

  it('sends reasoning format only when configured', async () => {
    configService.get.mockImplementation((key: string, fallback?: unknown) => {
      if (key === 'LLAMA_REASONING_FORMAT') {
        return 'deepseek';
      }

      return fallback;
    });
    mockConversationLookup();
    mockRecentPromptHistory();
    const fetchMock = mockSuccessfulLlamaFetch();

    await service.sendMessage({ message: '안녕' });
    const fetchBody = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body)) as {
      reasoning_format?: string;
    };

    expect(fetchBody.reasoning_format).toBe('deepseek');
  });

  it('sends attached images as OpenAI-compatible multimodal content', async () => {
    mockConversationLookup();
    mockRecentPromptHistory('사진 설명해줘');
    const fetchMock = mockSuccessfulLlamaFetch('사진 설명입니다.');

    await service.sendMessage({
      message: '사진 설명해줘',
      imageUrls: ['data:image/png;base64,iVBORw0KGgo=']
    });
    const fetchBody = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body)) as {
      messages: Array<{
        role: string;
        content:
          | string
          | Array<
              | { type: 'text'; text: string }
              | {
                  type: 'image_url';
                  image_url: {
                    url: string;
                  };
                }
            >;
      }>;
    };

    expect(fetchBody.messages).toEqual([
      {
        role: 'user',
        content: [
          { type: 'text', text: '사진 설명해줘' },
          {
            type: 'image_url',
            image_url: {
              url: 'data:image/png;base64,iVBORw0KGgo='
            }
          }
        ]
      }
    ]);
    expect(messageRepository.save).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        role: 'user',
        content: '사진 설명해줘'
      })
    );
  });

  it('accepts image objects with base64 and mimeType', async () => {
    mockConversationLookup();
    mockRecentPromptHistory('이미지 확인');
    const fetchMock = mockSuccessfulLlamaFetch();

    await service.sendMessage({
      message: '이미지 확인',
      images: [
        {
          base64: ' aGVsbG8= ',
          mimeType: 'image/jpeg'
        }
      ]
    });
    const fetchBody = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body)) as {
      messages: Array<{
        content: Array<{
          type: string;
          image_url?: {
            url: string;
          };
        }>;
      }>;
    };

    expect(fetchBody.messages[0].content[1]).toEqual({
      type: 'image_url',
      image_url: {
        url: 'data:image/jpeg;base64,aGVsbG8='
      }
    });
  });

  it('uses the configured llama-server API key when present', async () => {
    configService.get.mockImplementation((key: string, fallback?: unknown) => {
      if (key === 'LLAMA_API_KEY') {
        return 'local-secret';
      }

      return fallback;
    });
    mockConversationLookup();
    mockRecentPromptHistory();
    const fetchMock = mockSuccessfulLlamaFetch();

    await service.sendMessage({ message: '안녕' });

    expect(fetchMock).toHaveBeenCalledWith(
      'http://llama.local/v1/chat/completions',
      expect.objectContaining({
        headers: expect.objectContaining({
          Authorization: 'Bearer local-secret'
        })
      })
    );
  });

  it('does not expose inline reasoning tags in the public assistant content', async () => {
    mockConversationLookup();
    mockRecentPromptHistory();
    jest.spyOn(global, 'fetch').mockResolvedValue(
      mockFetchResponse({
        choices: [
          {
            finish_reason: 'stop',
            message: {
              role: 'assistant',
              reasoning_content: '비공개 추론',
              content: '<think>비공개 추론</think>\n최종 답변'
            }
          }
        ]
      })
    );

    const result = await service.sendMessage({ message: '안녕' });

    expect(result.message.content).toBe('최종 답변');
    expect(messageRepository.save).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        role: 'assistant',
        content: '최종 답변'
      })
    );
  });

  it('rejects repetitive llama responses before saving an assistant message', async () => {
    conversationRepository.findOne.mockImplementation(async ({ where }) => {
      const publicId = (where as { publicId: string }).publicId;

      return {
        id: 10,
        publicId,
        model: 'test-model'
      } as ChatConversation;
    });
    messageRepository.find.mockResolvedValueOnce([]).mockResolvedValueOnce([
      {
        id: 1,
        publicId: 'user-message-id',
        conversationId: 10,
        role: 'user',
        content: '안녕',
        model: 'test-model',
        latencyMs: null,
        finishReason: null,
        rawResponse: null,
        createdAt
      } as ChatMessage
    ]);
    jest.spyOn(Logger.prototype, 'warn').mockImplementation();
    jest.spyOn(global, 'fetch').mockResolvedValue(
      mockFetchResponse({
        choices: [
          {
            finish_reason: 'length',
            message: {
              role: 'assistant',
              content: '녕'.repeat(120)
            }
          }
        ]
      })
    );

    await expect(service.sendMessage({ message: '안녕' })).rejects.toThrow(BadGatewayException);
    expect(messageRepository.save).toHaveBeenCalledTimes(1);
    expect(messageRepository.save).toHaveBeenCalledWith(
      expect.objectContaining({
        role: 'user',
        content: '안녕'
      })
    );
  });

  it('rejects llama parse error messages before saving an assistant message', async () => {
    mockConversationLookup();
    mockRecentPromptHistory('사이트 읽을 수 있어?');
    jest.spyOn(Logger.prototype, 'warn').mockImplementation();
    jest.spyOn(global, 'fetch').mockResolvedValue(
      mockFetchResponse({
        choices: [
          {
            finish_reason: 'stop',
            message: {
              role: 'assistant',
              content:
                'Failed to parse input at pos 41: 사이트를 읽을 수 있는 방법은 다음과 같습니다.'
            }
          }
        ]
      })
    );

    await expect(service.sendMessage({ message: '사이트 읽을 수 있어?' })).rejects.toThrow(BadGatewayException);
    expect(messageRepository.save).toHaveBeenCalledTimes(1);
    expect(messageRepository.save).toHaveBeenCalledWith(
      expect.objectContaining({
        role: 'user',
        content: '사이트 읽을 수 있어?'
      })
    );
  });

  it('prepends configured and stored system prompts to llama requests', async () => {
    configService.get.mockImplementation((key: string, fallback?: unknown) => {
      if (key === 'LLAMA_SYSTEM_PROMPT') {
        return ' 서버 공통 규칙 ';
      }

      return fallback;
    });
    conversationRepository.findOne.mockImplementation(async ({ where }) => {
      const publicId = (where as { publicId: string }).publicId;

      return {
        id: 10,
        publicId,
        model: 'test-model'
      } as ChatConversation;
    });
    messageRepository.find.mockResolvedValueOnce([
      {
        id: 2,
        publicId: 'system-message-id',
        conversationId: 10,
        role: 'system',
        content: '대화별 규칙',
        model: 'test-model',
        latencyMs: null,
        finishReason: null,
        rawResponse: null,
        createdAt
      } as ChatMessage
    ]).mockResolvedValueOnce([
      {
        id: 1,
        publicId: 'user-message-id',
        conversationId: 10,
        role: 'user',
        content: '안녕',
        model: 'test-model',
        latencyMs: null,
        finishReason: null,
        rawResponse: null,
        createdAt
      } as ChatMessage
    ]);
    const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue(
      mockFetchResponse({
        choices: [
          {
            finish_reason: 'stop',
            message: {
              role: 'assistant',
              content: '안녕하세요.'
            }
          }
        ]
      })
    );

    await service.sendMessage({ message: '안녕' });
    const fetchBody = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body)) as {
      messages: Array<{ role: string; content: string }>;
    };

    expect(fetchBody.messages).toEqual([
      { role: 'system', content: '서버 공통 규칙' },
      { role: 'system', content: '대화별 규칙' },
      { role: 'user', content: '안녕' }
    ]);
  });

  it('sends only the previous turn and current user message as llama conversation history', async () => {
    conversationRepository.findOne.mockImplementation(async ({ where }) => {
      const publicId = (where as { publicId: string }).publicId;

      return {
        id: 10,
        publicId,
        model: 'test-model'
      } as ChatConversation;
    });
    messageRepository.find.mockResolvedValueOnce([]).mockResolvedValueOnce([
      {
        id: 5,
        publicId: 'current-user-message-id',
        conversationId: 10,
        role: 'user',
        content: '새 질문',
        model: 'test-model',
        latencyMs: null,
        finishReason: null,
        rawResponse: null,
        createdAt
      } as ChatMessage,
      {
        id: 4,
        publicId: 'previous-assistant-message-id',
        conversationId: 10,
        role: 'assistant',
        content: '이전 답변',
        model: 'test-model',
        latencyMs: 42,
        finishReason: 'stop',
        rawResponse: null,
        createdAt
      } as ChatMessage,
      {
        id: 3,
        publicId: 'previous-user-message-id',
        conversationId: 10,
        role: 'user',
        content: '이전 질문',
        model: 'test-model',
        latencyMs: null,
        finishReason: null,
        rawResponse: null,
        createdAt
      } as ChatMessage
    ]);
    const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue(
      mockFetchResponse({
        choices: [
          {
            finish_reason: 'stop',
            message: {
              role: 'assistant',
              content: '새 답변'
            }
          }
        ]
      })
    );

    await service.sendMessage({
      conversationId: 'conversation-id',
      message: '새 질문'
    });
    const fetchBody = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body)) as {
      messages: Array<{ role: string; content: string }>;
    };

    expect(messageRepository.find).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        order: {
          createdAt: 'DESC',
          id: 'DESC'
        },
        take: 3
      })
    );
    expect(fetchBody.messages).toEqual([
      { role: 'user', content: '이전 질문' },
      { role: 'assistant', content: '이전 답변' },
      { role: 'user', content: '새 질문' }
    ]);
  });

  it('throws NotFoundException when a conversation does not exist', async () => {
    conversationRepository.findOne.mockResolvedValue(null);

    await expect(service.getMessages('missing-conversation')).rejects.toBeInstanceOf(NotFoundException);
  });

  it('returns the legacy reply shape for POST /chat callers', async () => {
    conversationRepository.findOne.mockImplementation(async ({ where }) => {
      const publicId = (where as { publicId: string }).publicId;

      return {
        id: 10,
        publicId,
        model: 'test-model'
      } as ChatConversation;
    });
    messageRepository.find.mockResolvedValue([
      {
        id: 1,
        publicId: 'user-message-id',
        conversationId: 10,
        role: 'user',
        content: '안녕',
        model: 'test-model',
        latencyMs: null,
        finishReason: null,
        rawResponse: null,
        createdAt
      } as ChatMessage
    ]);
    const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue(
      mockFetchResponse({
        choices: [
          {
            finish_reason: 'stop',
            message: {
              role: 'assistant',
              content: '안녕하세요.'
            }
          }
        ]
      })
    );

    await expect(
      service.sendLegacyMessage({
        message: '안녕',
        history: [
          { role: 'user', content: '오래된 질문' },
          { role: 'assistant', content: '오래된 답변' },
          { role: 'user', content: '이전 질문' },
          { role: 'assistant', content: '이전 답변' },
          { role: 'user', content: '안녕' }
        ]
      })
    ).resolves.toMatchObject({
      reply: '안녕하세요.',
      message: '안녕하세요.',
      data: {
        message: {
          content: '안녕하세요.'
        }
      }
    });
    const fetchBody = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body)) as {
      messages: Array<{ role: string; content: string }>;
    };

    expect(fetchBody.messages).toEqual([
      { role: 'user', content: '이전 질문' },
      { role: 'assistant', content: '이전 답변' },
      { role: 'user', content: '안녕' }
    ]);
  });

  it('maps conversation history to the public response shape', async () => {
    conversationRepository.findOne.mockResolvedValue({
      id: 10,
      publicId: 'conversation-id',
      model: 'test-model'
    } as ChatConversation);
    messageRepository.find.mockResolvedValue([
      {
        publicId: 'message-id',
        role: 'assistant',
        content: '응답',
        model: 'test-model',
        latencyMs: 42,
        finishReason: 'stop',
        createdAt
      } as ChatMessage
    ]);

    await expect(service.getMessages('conversation-id')).resolves.toEqual({
      conversationId: 'conversation-id',
      model: 'test-model',
      messages: [
        {
          id: 'message-id',
          role: 'assistant',
          content: '응답',
          model: 'test-model',
          latencyMs: 42,
          finishReason: 'stop',
          createdAt: '2026-04-22T00:00:00.000Z'
        }
      ]
    });
  });

  it('returns a stable BadGatewayException when llama-server is unreachable', async () => {
    conversationRepository.findOne.mockImplementation(async ({ where }) => {
      const publicId = (where as { publicId: string }).publicId;

      return {
        id: 10,
        publicId,
        model: 'test-model'
      } as ChatConversation;
    });
    messageRepository.find.mockResolvedValue([
      {
        id: 1,
        publicId: 'user-message-id',
        conversationId: 10,
        role: 'user',
        content: '안녕',
        model: 'test-model',
        latencyMs: null,
        finishReason: null,
        rawResponse: null,
        createdAt
      } as ChatMessage
    ]);
    jest.spyOn(Logger.prototype, 'error').mockImplementation();
    jest.spyOn(global, 'fetch').mockRejectedValue(new TypeError('fetch failed'));

    await expect(service.sendMessage({ message: '안녕' })).rejects.toThrow(BadGatewayException);
    await expect(service.sendMessage({ message: '안녕' })).rejects.toMatchObject({
      response: {
        message: 'llama-server에 연결할 수 없습니다. LLAMA_BASE_URL과 네트워크 접근성을 확인해주세요.'
      }
    });
  });
});

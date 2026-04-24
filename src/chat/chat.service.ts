import { BadGatewayException, BadRequestException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'node:crypto';
import { In, Repository } from 'typeorm';
import { ChatImageDto, LegacySendChatMessageDto, SendChatMessageDto } from './dto/send-chat-message.dto';
import { ChatConversation } from './entities/chat-conversation.entity';
import { ChatMessage } from './entities/chat-message.entity';
import { ChatRole, LlamaChatCompletionResponse, LlamaChatContent, LlamaChatMessage } from './chat.types';

@Injectable()
export class ChatService {
  private static readonly PROMPT_PREVIOUS_MESSAGE_LIMIT = 2;
  private static readonly PROMPT_CONVERSATION_MESSAGE_LIMIT = 3;
  private static readonly MIN_DEGENERATE_RESPONSE_LENGTH = 80;
  private static readonly MAX_DOMINANT_CHARACTER_RATIO = 0.35;
  private static readonly LLAMA_PARSE_ERROR_PATTERN = /^Failed to parse input at pos \d+:/i;

  private readonly logger = new Logger(ChatService.name);

  constructor(
    @InjectRepository(ChatConversation)
    private readonly conversationRepository: Repository<ChatConversation>,
    @InjectRepository(ChatMessage)
    private readonly messageRepository: Repository<ChatMessage>,
    private readonly configService: ConfigService
  ) {}

  async sendMessage(dto: SendChatMessageDto) {
    const userContent = dto.message.trim();
    const clientNickname = this.normalizeClientNickname(dto.clientNickname);

    if (!userContent) {
      throw new BadRequestException('메시지를 입력해주세요.');
    }

    const imageUrls = this.normalizeChatImages(dto);
    const model = dto.model?.trim() || this.configService.getOrThrow<string>('LLAMA_MODEL');
    const conversation = dto.conversationId
      ? await this.findConversationByPublicId(dto.conversationId)
      : await this.createConversation(model, dto.clientSessionId, clientNickname, userContent);

    if (dto.conversationId) {
      await this.saveClientNicknameWhenChanged(conversation, clientNickname);
    }

    await this.insertMessage({
      conversationId: conversation.id,
      role: 'user',
      content: userContent,
      model
    });

    const history = await this.getRecentPromptHistory(conversation.id);
    const startedAt = Date.now();
    const llamaResponse = await this.requestLlama({
      model,
      messages: this.buildPromptMessages(
        this.attachImagesToLatestUserMessage(
          history.map((message) => ({
            role: message.role,
            content: message.content
          })),
          imageUrls
        )
      ),
      temperature: dto.temperature ?? this.getDefaultTemperature(),
      topP: dto.topP ?? this.getDefaultTopP(),
      maxTokens: dto.maxTokens ?? this.getDefaultMaxTokens(),
      enableThinking: dto.enableThinking ?? this.getDefaultEnableThinking()
    });
    const latencyMs = Date.now() - startedAt;
    const finishReason = llamaResponse.choices?.[0]?.finish_reason;
    const assistantContent = this.getAssistantContent(llamaResponse);

    if (!assistantContent) {
      throw new BadGatewayException('llama-server 응답이 비어 있습니다.');
    }

    this.assertAssistantContentUsable(assistantContent, finishReason);

    const responseModel = llamaResponse.model?.trim() || model;

    const assistantMessage = await this.insertMessage({
      conversationId: conversation.id,
      role: 'assistant',
      content: assistantContent,
      model: responseModel,
      latencyMs,
      finishReason,
      rawResponse: llamaResponse
    });

    return {
      conversationId: conversation.publicId,
      model: responseModel,
      latencyMs,
      message: {
        id: assistantMessage.publicId,
        role: 'assistant',
        content: assistantContent,
        createdAt: assistantMessage.createdAt?.toISOString?.() ?? new Date().toISOString()
      }
    };
  }

  async sendLegacyMessage(dto: LegacySendChatMessageDto) {
    const userContent = dto.message.trim();
    const clientNickname = this.normalizeClientNickname(dto.clientNickname);

    if (!userContent) {
      throw new BadRequestException('메시지를 입력해주세요.');
    }

    const imageUrls = this.normalizeChatImages(dto);
    const model = this.configService.getOrThrow<string>('LLAMA_MODEL');
    const conversation = await this.createConversation(model, undefined, clientNickname, userContent);

    await this.insertMessage({
      conversationId: conversation.id,
      role: 'user',
      content: userContent,
      model
    });

    const startedAt = Date.now();
    const llamaResponse = await this.requestLlama({
      model,
      messages: this.buildPromptMessages(
        this.attachImagesToLatestUserMessage(this.buildLegacyPromptHistory(dto.history, userContent), imageUrls)
      ),
      temperature: this.getDefaultTemperature(),
      topP: this.getDefaultTopP(),
      maxTokens: this.getDefaultMaxTokens(),
      enableThinking: this.getDefaultEnableThinking()
    });
    const latencyMs = Date.now() - startedAt;
    const finishReason = llamaResponse.choices?.[0]?.finish_reason;
    const assistantContent = this.getAssistantContent(llamaResponse);

    if (!assistantContent) {
      throw new BadGatewayException('llama-server 응답이 비어 있습니다.');
    }

    this.assertAssistantContentUsable(assistantContent, finishReason);

    const responseModel = llamaResponse.model?.trim() || model;

    const assistantMessage = await this.insertMessage({
      conversationId: conversation.id,
      role: 'assistant',
      content: assistantContent,
      model: responseModel,
      latencyMs,
      finishReason,
      rawResponse: llamaResponse
    });

    const response = {
      conversationId: conversation.publicId,
      model: responseModel,
      latencyMs,
      message: {
        id: assistantMessage.publicId,
        role: 'assistant',
        content: assistantContent,
        createdAt: assistantMessage.createdAt?.toISOString?.() ?? new Date().toISOString()
      }
    };

    return {
      reply: response.message.content,
      message: response.message.content,
      data: response
    };
  }

  async getMessages(conversationId: string) {
    const conversation = await this.findConversationByPublicId(conversationId);
    const messages = await this.getConversationHistory(conversation.id);

    return {
      conversationId: conversation.publicId,
      model: conversation.model,
      messages: messages.map((message) => ({
        id: message.publicId,
        role: message.role,
        content: message.content,
        model: message.model,
        latencyMs: message.latencyMs,
        finishReason: message.finishReason,
        createdAt: message.createdAt.toISOString()
      }))
    };
  }

  private async createConversation(
    model: string,
    clientSessionId?: string,
    clientNickname?: string,
    firstMessage?: string
  ): Promise<ChatConversation> {
    const publicId = randomUUID();
    const title = firstMessage ? firstMessage.slice(0, 120) : null;

    await this.conversationRepository.save(
      this.conversationRepository.create({
        publicId,
        clientSessionId: clientSessionId ?? null,
        clientNickname: clientNickname ?? null,
        title,
        model
      })
    );

    return this.findConversationByPublicId(publicId);
  }

  private async findConversationByPublicId(publicId: string): Promise<ChatConversation> {
    const conversation = await this.conversationRepository.findOne({
      where: { publicId }
    });

    if (!conversation) {
      throw new NotFoundException('대화 기록을 찾을 수 없습니다.');
    }

    return conversation;
  }

  private async saveClientNicknameWhenChanged(conversation: ChatConversation, clientNickname?: string): Promise<void> {
    if (!clientNickname || conversation.clientNickname === clientNickname) {
      return;
    }

    conversation.clientNickname = clientNickname;
    await this.conversationRepository.save(conversation);
  }

  private normalizeClientNickname(clientNickname?: string): string | undefined {
    const trimmedNickname = clientNickname?.trim();

    return trimmedNickname || undefined;
  }

  private async insertMessage(params: {
    conversationId: number;
    role: ChatRole;
    content: string;
    model: string;
    latencyMs?: number;
    finishReason?: string;
    rawResponse?: LlamaChatCompletionResponse;
  }): Promise<ChatMessage> {
    return this.messageRepository.save(
      this.messageRepository.create({
        publicId: randomUUID(),
        conversationId: params.conversationId,
        role: params.role,
        content: params.content,
        model: params.model,
        latencyMs: params.latencyMs ?? null,
        finishReason: params.finishReason ?? null,
        rawResponse: params.rawResponse ?? null
      })
    );
  }

  private buildPromptMessages(history: LlamaChatMessage[]): LlamaChatMessage[] {
    const configuredSystemPrompt = this.getConfiguredSystemPrompt();
    const systemMessages = history.filter((message) => message.role === 'system');
    const conversationMessages = history.filter((message) => message.role !== 'system');

    return [
      ...(configuredSystemPrompt ? [{ role: 'system' as const, content: configuredSystemPrompt }] : []),
      ...systemMessages,
      ...conversationMessages
    ];
  }

  private normalizeChatImages(dto: Pick<SendChatMessageDto, 'imageUrls' | 'images'>): string[] {
    const urls = [
      ...(dto.imageUrls ?? []).map((url) => url.trim()),
      ...(dto.images ?? []).map((image) => this.normalizeChatImage(image))
    ].filter(Boolean);

    if (urls.length > 4) {
      throw new BadRequestException('이미지는 최대 4개까지 첨부할 수 있습니다.');
    }

    for (const url of urls) {
      this.assertSupportedImageUrl(url);
    }

    return urls;
  }

  private normalizeChatImage(image: ChatImageDto): string {
    const url = image.url?.trim() || image.dataUrl?.trim();

    if (url) {
      return url;
    }

    const base64 = image.base64?.replace(/\s+/g, '');
    const mimeType = image.mimeType?.trim().toLowerCase();

    if (base64 && mimeType) {
      return `data:${mimeType};base64,${base64}`;
    }

    throw new BadRequestException('이미지는 url, dataUrl 또는 base64와 mimeType을 함께 전달해주세요.');
  }

  private assertSupportedImageUrl(url: string): void {
    if (/^https?:\/\/\S+$/i.test(url)) {
      return;
    }

    if (/^data:image\/(png|jpe?g|webp|gif);base64,[a-z0-9+/=\s]+$/i.test(url)) {
      return;
    }

    throw new BadRequestException('이미지는 http(s) URL 또는 data:image/...;base64,... 형식이어야 합니다.');
  }

  private attachImagesToLatestUserMessage(messages: LlamaChatMessage[], imageUrls: string[]): LlamaChatMessage[] {
    if (imageUrls.length === 0) {
      return messages;
    }

    let latestUserMessageIndex = -1;

    for (let index = messages.length - 1; index >= 0; index -= 1) {
      if (messages[index].role === 'user') {
        latestUserMessageIndex = index;
        break;
      }
    }

    if (latestUserMessageIndex < 0) {
      return messages;
    }

    return messages.map((message, index) =>
      index === latestUserMessageIndex
        ? {
            ...message,
            content: this.buildUserContentWithImages(message.content, imageUrls)
          }
        : message
    );
  }

  private buildUserContentWithImages(content: LlamaChatContent, imageUrls: string[]): LlamaChatContent {
    const text = typeof content === 'string' ? content : content.find((part) => part.type === 'text')?.text || '';

    return [
      { type: 'text', text },
      ...imageUrls.map((url) => ({
        type: 'image_url' as const,
        image_url: { url }
      }))
    ];
  }

  private getConfiguredSystemPrompt(): string | undefined {
    const systemPrompt = this.configService.get<string>('LLAMA_SYSTEM_PROMPT')?.trim();

    return systemPrompt || undefined;
  }

  private getDefaultTemperature(): number {
    return this.getNumberConfig('LLAMA_TEMPERATURE', 0.7);
  }

  private getDefaultTopP(): number {
    return this.getNumberConfig('LLAMA_TOP_P', 0.8);
  }

  private getDefaultTopK(): number {
    return this.getNumberConfig('LLAMA_TOP_K', 20);
  }

  private getDefaultMinP(): number {
    return this.getNumberConfig('LLAMA_MIN_P', 0);
  }

  private getDefaultMaxTokens(): number {
    return this.getNumberConfig('LLAMA_MAX_TOKENS', 256);
  }

  private getDefaultFrequencyPenalty(): number {
    return this.getNumberConfig('LLAMA_FREQUENCY_PENALTY', 0);
  }

  private getDefaultPresencePenalty(): number {
    return this.getNumberConfig('LLAMA_PRESENCE_PENALTY', 1.5);
  }

  private getDefaultRepeatPenalty(): number {
    return this.getNumberConfig('LLAMA_REPEAT_PENALTY', 1);
  }

  private getDefaultEnableThinking(): boolean {
    return this.getBooleanConfig('LLAMA_ENABLE_THINKING', false);
  }

  private getConfiguredReasoningFormat(): string | undefined {
    const reasoningFormat = this.configService.get<string>('LLAMA_REASONING_FORMAT')?.trim();

    return reasoningFormat || undefined;
  }

  private getLlamaApiKey(): string {
    const apiKey = this.configService.get<string>('LLAMA_API_KEY')?.trim();

    return apiKey || 'no-key';
  }

  private getNumberConfig(key: string, fallback: number): number {
    const value = Number(this.configService.get<number | string>(key, fallback));

    return Number.isFinite(value) ? value : fallback;
  }

  private getBooleanConfig(key: string, fallback: boolean): boolean {
    const value = this.configService.get<boolean | string>(key, fallback);

    if (typeof value === 'boolean') {
      return value;
    }

    if (typeof value === 'string') {
      const normalizedValue = value.trim().toLowerCase();

      if (['true', '1', 'yes', 'on'].includes(normalizedValue)) {
        return true;
      }

      if (['false', '0', 'no', 'off'].includes(normalizedValue)) {
        return false;
      }
    }

    return fallback;
  }

  private buildLegacyPromptHistory(history: unknown[] | undefined, userContent: string): LlamaChatMessage[] {
    const normalizedHistory = this.normalizeLegacyHistory(history);
    const systemMessages = normalizedHistory.filter((message) => message.role === 'system');
    const conversationMessages = normalizedHistory.filter((message) => message.role !== 'system');
    const previousConversationMessages =
      conversationMessages.at(-1)?.role === 'user' && conversationMessages.at(-1)?.content === userContent
        ? conversationMessages.slice(0, -1)
        : conversationMessages;
    const recentConversationMessages = previousConversationMessages.slice(-ChatService.PROMPT_PREVIOUS_MESSAGE_LIMIT);

    return [...systemMessages, ...recentConversationMessages, { role: 'user', content: userContent }];
  }

  private async getConversationHistory(conversationId: number): Promise<ChatMessage[]> {
    return this.messageRepository.find({
      where: { conversationId },
      order: {
        createdAt: 'ASC',
        id: 'ASC'
      }
    });
  }

  private async getRecentPromptHistory(conversationId: number): Promise<ChatMessage[]> {
    const [systemMessages, recentConversationMessages] = await Promise.all([
      this.getConversationSystemMessages(conversationId),
      this.getRecentConversationMessages(conversationId)
    ]);

    return [...systemMessages, ...recentConversationMessages];
  }

  private async getConversationSystemMessages(conversationId: number): Promise<ChatMessage[]> {
    return this.messageRepository.find({
      where: {
        conversationId,
        role: 'system'
      },
      order: {
        createdAt: 'ASC',
        id: 'ASC'
      }
    });
  }

  private async getRecentConversationMessages(conversationId: number): Promise<ChatMessage[]> {
    const messages = await this.messageRepository.find({
      where: {
        conversationId,
        role: In(['user', 'assistant'])
      },
      order: {
        createdAt: 'DESC',
        id: 'DESC'
      },
      take: ChatService.PROMPT_CONVERSATION_MESSAGE_LIMIT
    });

    return messages.reverse();
  }

  private normalizeLegacyHistory(history: unknown[] | undefined): LlamaChatMessage[] {
    if (!history) {
      return [];
    }

    return history.flatMap((message): LlamaChatMessage[] => {
      if (!message || typeof message !== 'object') {
        return [];
      }

      const value = message as Record<string, unknown>;
      const role = value.role;
      const content = value.content;

      if ((role !== 'system' && role !== 'user' && role !== 'assistant') || typeof content !== 'string') {
        return [];
      }

      const trimmedContent = content.trim();

      return trimmedContent ? [{ role, content: trimmedContent }] : [];
    });
  }

  private async requestLlama(params: {
    model: string;
    messages: LlamaChatMessage[];
    temperature: number;
    topP: number;
    maxTokens: number;
    enableThinking: boolean;
  }): Promise<LlamaChatCompletionResponse> {
    const baseUrl = this.configService.getOrThrow<string>('LLAMA_BASE_URL').replace(/\/+$/, '');
    const timeoutMs = this.configService.get<number>('LLAMA_TIMEOUT_MS', 120000);
    const apiKey = this.getLlamaApiKey();
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);
    const body: Record<string, unknown> = {
      model: params.model,
      messages: params.messages,
      temperature: params.temperature,
      top_p: params.topP,
      top_k: this.getDefaultTopK(),
      min_p: this.getDefaultMinP(),
      max_tokens: params.maxTokens,
      frequency_penalty: this.getDefaultFrequencyPenalty(),
      presence_penalty: this.getDefaultPresencePenalty(),
      repeat_penalty: this.getDefaultRepeatPenalty(),
      stream: false
    };
    const reasoningFormat = this.getConfiguredReasoningFormat();

    if (reasoningFormat) {
      body.reasoning_format = reasoningFormat;
    }

    if (params.enableThinking) {
      body.chat_template_kwargs = {
        enable_thinking: true
      };
    }

    try {
      const response = await fetch(`${baseUrl}/v1/chat/completions`, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`
        },
        body: JSON.stringify(body),
        signal: controller.signal
      });
      const payload = await this.parseLlamaResponse(response);

      if (!response.ok) {
        throw new BadGatewayException(payload.error?.message || `llama-server 요청 실패: HTTP ${response.status}`);
      }

      return payload;
    } catch (error) {
      if (error instanceof BadGatewayException) {
        throw error;
      }

      if (this.isAbortError(error)) {
        throw new BadGatewayException('llama-server 응답 시간이 초과되었습니다.');
      }

      this.logger.error(`llama-server 요청 실패 (${baseUrl}): ${this.describeError(error)}`);

      throw new BadGatewayException(
        'llama-server에 연결할 수 없습니다. LLAMA_BASE_URL과 네트워크 접근성을 확인해주세요.'
      );
    } finally {
      clearTimeout(timeout);
    }
  }

  private async parseLlamaResponse(response: Response): Promise<LlamaChatCompletionResponse> {
    const text = await response.text();

    if (!text.trim()) {
      return {};
    }

    try {
      return JSON.parse(text) as LlamaChatCompletionResponse;
    } catch (error) {
      this.logger.error(`llama-server JSON 응답 파싱 실패: ${this.describeError(error)}`);
      throw new BadGatewayException('llama-server 응답이 올바른 JSON이 아닙니다.');
    }
  }

  private getAssistantContent(llamaResponse: LlamaChatCompletionResponse): string | undefined {
    const content = llamaResponse.choices?.[0]?.message?.content;

    if (typeof content !== 'string') {
      return undefined;
    }

    return (
      content
        .replace(/<think>[\s\S]*?<\/think>/gi, '')
        .replace(/<think>[\s\S]*$/i, '')
        .trim() || undefined
    );
  }

  private isAbortError(error: unknown): boolean {
    return error instanceof Error && error.name === 'AbortError';
  }

  private describeError(error: unknown): string {
    if (!(error instanceof Error)) {
      return String(error);
    }

    const cause = (error as Error & { cause?: unknown }).cause;

    if (cause instanceof Error && cause.message) {
      return `${error.message}: ${cause.message}`;
    }

    return error.message;
  }

  private assertAssistantContentUsable(content: string, finishReason?: string): void {
    if (ChatService.LLAMA_PARSE_ERROR_PATTERN.test(content)) {
      this.logger.warn(`llama-server 파싱 오류 응답 차단: finish_reason=${finishReason ?? 'unknown'}`);

      throw new BadGatewayException(
        'llama-server가 입력 파싱 오류를 반환하여 저장하지 않았습니다. 모델/채팅 템플릿 설정을 확인해주세요.'
      );
    }

    if (!this.isDegenerateAssistantContent(content)) {
      return;
    }

    this.logger.warn(`llama-server 반복 응답 차단: finish_reason=${finishReason ?? 'unknown'}`);

    throw new BadGatewayException(
      'llama-server 응답이 반복 패턴으로 판단되어 저장하지 않았습니다. 모델/채팅 템플릿과 반복 억제 설정을 확인해주세요.'
    );
  }

  private isDegenerateAssistantContent(content: string): boolean {
    const compactContent = content.replace(/\s+/g, '');

    if (compactContent.length < ChatService.MIN_DEGENERATE_RESPONSE_LENGTH) {
      return false;
    }

    if (/([^\s])\1{15,}/u.test(compactContent) || this.hasRepeatedChunk(compactContent)) {
      return true;
    }

    return this.hasDominantCharacter(compactContent);
  }

  private hasRepeatedChunk(content: string): boolean {
    for (let chunkSize = 2; chunkSize <= 12; chunkSize += 1) {
      if (new RegExp(`(.{${chunkSize}})\\1{8,}`, 'u').test(content)) {
        return true;
      }
    }

    return false;
  }

  private hasDominantCharacter(content: string): boolean {
    const characterCounts = new Map<string, number>();
    let maxCount = 0;

    for (const character of content) {
      const nextCount = (characterCounts.get(character) ?? 0) + 1;
      characterCounts.set(character, nextCount);
      maxCount = Math.max(maxCount, nextCount);
    }

    return maxCount / Array.from(content).length > ChatService.MAX_DOMINANT_CHARACTER_RATIO;
  }
}

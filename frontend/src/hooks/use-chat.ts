import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChatlaetusService, ChatRole } from '~/services/chatlaetus.service';

export interface ChatMessage {
  id: string;
  role: ChatRole;
  content: string;
  createdAt: number;
}

export type ServerStatus = 'checking' | 'online' | 'offline';

const createMessageId = () => `${Date.now()}-${crypto.randomUUID()}`;

const getInitialModelName = () => import.meta.env.VITE_LLAMA_MODEL?.trim() || 'ggml-org/gemma-4-E2B-it-GGUF';

const getInitialClientSessionId = () => {
  const storageKey = 'chatlaetus.clientSessionId';
  const savedId = window.localStorage.getItem(storageKey);

  if (savedId) {
    return savedId;
  }

  const nextId = crypto.randomUUID();
  window.localStorage.setItem(storageKey, nextId);
  return nextId;
};

export const useChat = () => {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [modelName, setModelName] = useState(getInitialModelName);
  const [temperature, setTemperature] = useState(0.7);
  const [maxTokens, setMaxTokens] = useState(512);
  const [serverStatus, setServerStatus] = useState<ServerStatus>('checking');
  const [serverMessage, setServerMessage] = useState('서버 연결을 확인하는 중입니다.');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const requestControllerRef = useRef<AbortController | null>(null);
  const clientSessionId = useMemo(getInitialClientSessionId, []);
  const [conversationId, setConversationId] = useState<string | undefined>();

  const checkServer = useCallback(async () => {
    const controller = new AbortController();
    setServerStatus('checking');
    setServerMessage('API 서버 연결을 확인하는 중입니다.');

    try {
      await ChatlaetusService.getHealth(controller.signal);
      setServerStatus('online');
      setServerMessage('API 서버 연결됨');
      setErrorMessage(null);
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        return;
      }

      setServerStatus('offline');
      setServerMessage('연결 실패');
      setErrorMessage(error instanceof Error ? error.message : 'API 서버에 연결하지 못했습니다.');
    }

    return () => controller.abort();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setServerStatus('checking');
    setServerMessage('API 서버 연결을 확인하는 중입니다.');

    ChatlaetusService.getHealth(controller.signal)
      .then(() => {
        setServerStatus('online');
        setServerMessage('API 서버 연결됨');
        setErrorMessage(null);
      })
      .catch((error) => {
        if (error instanceof DOMException && error.name === 'AbortError') {
          return;
        }

        setServerStatus('offline');
        setServerMessage('연결 실패');
        setErrorMessage(error instanceof Error ? error.message : 'API 서버에 연결하지 못했습니다.');
      });

    return () => controller.abort();
  }, []);

  const sendMessage = useCallback(async () => {
    const content = input.trim();
    const model = modelName.trim();

    if (!content || !model || isLoading) {
      return;
    }

    const userMessage: ChatMessage = {
      id: createMessageId(),
      role: 'user',
      content,
      createdAt: Date.now()
    };

    const nextMessages = [...messages, userMessage];
    const controller = new AbortController();
    requestControllerRef.current = controller;

    setMessages(nextMessages);
    setInput('');
    setIsLoading(true);
    setErrorMessage(null);

    const request = {
      conversationId,
      clientSessionId,
      message: content,
      model,
      temperature,
      maxTokens
    };

    try {
      const response = await ChatlaetusService.sendMessage(request, controller.signal);
      const assistantContent = response.message.content.trim();

      if (!assistantContent) {
        throw new Error('모델 응답이 비어 있습니다.');
      }

      const assistantMessage: ChatMessage = {
        id: response.message.id ?? createMessageId(),
        role: 'assistant',
        content: assistantContent,
        createdAt: new Date(response.message.createdAt).getTime()
      };

      setConversationId(response.conversationId);
      setMessages((currentMessages) => [...currentMessages, assistantMessage]);
      setServerStatus('online');
      setServerMessage(`API 서버 연결됨 · ${response.latencyMs}ms`);
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        setErrorMessage('요청이 중지되었습니다.');
        return;
      }

      setServerStatus('offline');
      setServerMessage('요청 실패');
      setErrorMessage(error instanceof Error ? error.message : '요청 처리 중 알 수 없는 오류가 발생했습니다.');
    } finally {
      setIsLoading(false);
      requestControllerRef.current = null;
    }
  }, [input, isLoading, maxTokens, messages, modelName, temperature]);

  const stopGeneration = useCallback(() => {
    requestControllerRef.current?.abort();
  }, []);

  const resetChat = useCallback(() => {
    requestControllerRef.current?.abort();
    setMessages([]);
    setInput('');
    setConversationId(undefined);
    setErrorMessage(null);
    setIsLoading(false);
  }, []);

  return {
    messages,
    input,
    setInput,
    modelName,
    setModelName,
    temperature,
    setTemperature,
    maxTokens,
    setMaxTokens,
    serverStatus,
    serverMessage,
    errorMessage,
    isLoading,
    checkServer,
    sendMessage,
    stopGeneration,
    resetChat
  };
};

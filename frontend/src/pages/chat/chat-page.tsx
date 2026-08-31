import { FormEvent } from 'react';
import { MessageList } from '~/components/chat/message-list';
import { useChat } from '~/hooks/use-chat';

import styles from './chat-page.module.scss';

const statusLabel = {
  checking: '확인 중',
  online: '온라인',
  offline: '오프라인'
};

export const ChatPage = () => {
  const {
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
  } = useChat();

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void sendMessage();
  };

  return (
    <main className={styles.chatPage}>
      <section className={styles.chatShell} aria-label="로컬 LLM 채팅">
        <header className={styles.header}>
          <div>
            <p className={styles.kicker}>LOCAL LLAMA-SERVER</p>
            <h1>로컬 LLM 채팅</h1>
          </div>
          <div className={`${styles.statusBadge} ${styles[serverStatus]}`}>
            <span>{statusLabel[serverStatus]}</span>
            <small>{serverMessage}</small>
          </div>
        </header>

        <section className={styles.settings} aria-label="요청 설정">
          <label className={styles.field}>
            <span>모델</span>
            <input value={modelName} onChange={(event) => setModelName(event.target.value)} placeholder="ggml-org/gemma-4-E2B-it-GGUF" disabled={isLoading} />
          </label>
          <label className={styles.field}>
            <span>온도</span>
            <input
              type="number"
              min="0"
              max="2"
              step="0.1"
              value={temperature}
              onChange={(event) => setTemperature(Number(event.target.value))}
              disabled={isLoading}
            />
          </label>
          <label className={styles.field}>
            <span>최대 토큰</span>
            <input
              type="number"
              min="32"
              max="512"
              step="32"
              value={maxTokens}
              onChange={(event) => setMaxTokens(Number(event.target.value))}
              disabled={isLoading}
            />
          </label>
          <button className={styles.secondaryButton} type="button" onClick={() => void checkServer()} disabled={isLoading || serverStatus === 'checking'}>
            연결 확인
          </button>
        </section>

        <section className={styles.messagesPanel} aria-live="polite">
          <MessageList messages={messages} isLoading={isLoading} />
          {errorMessage ? <div className={styles.errorBox}>{errorMessage}</div> : null}
        </section>

        <form className={styles.composer} onSubmit={handleSubmit}>
          <textarea
            value={input}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey) {
                event.preventDefault();
                void sendMessage();
              }
            }}
            placeholder="메시지를 입력하세요. Enter로 보내고 Shift+Enter로 줄바꿈합니다."
            rows={3}
            disabled={isLoading}
          />
          <div className={styles.composerActions}>
            <button className={styles.secondaryButton} type="button" onClick={resetChat} disabled={messages.length === 0 && !input && !errorMessage}>
              초기화
            </button>
            <button className={styles.secondaryButton} type="button" onClick={stopGeneration} disabled={!isLoading}>
              중지
            </button>
            <button className={styles.primaryButton} type="submit" disabled={isLoading || !input.trim() || !modelName.trim()}>
              보내기
            </button>
          </div>
        </form>
      </section>
    </main>
  );
};

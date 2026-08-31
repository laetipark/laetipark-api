import { ChatMessage } from '~/hooks/use-chat';

import styles from './message-list.module.scss';

interface MessageListProps {
  messages: ChatMessage[];
  isLoading: boolean;
}

const roleLabels: Record<ChatMessage['role'], string> = {
  system: '시스템',
  user: '나',
  assistant: 'AI'
};

export const MessageList = ({ messages, isLoading }: MessageListProps) => {
  if (messages.length === 0 && !isLoading) {
    return (
      <div className={styles.emptyState}>
        <h2>로컬 LLM에 메시지를 보내보세요.</h2>
        <p>휴대폰에서 실행 중인 llama-server로 요청을 보내고 응답을 이 화면에 표시합니다.</p>
      </div>
    );
  }

  return (
    <div className={styles.messageList}>
      {messages.map((message) => (
        <article key={message.id} className={`${styles.message} ${styles[message.role]}`}>
          <div className={styles.messageMeta}>
            <span>{roleLabels[message.role]}</span>
            <time dateTime={new Date(message.createdAt).toISOString()}>
              {new Intl.DateTimeFormat('ko-KR', {
                hour: '2-digit',
                minute: '2-digit'
              }).format(message.createdAt)}
            </time>
          </div>
          <p>{message.content}</p>
        </article>
      ))}
      {isLoading ? (
        <article className={`${styles.message} ${styles.assistant}`}>
          <div className={styles.messageMeta}>
            <span>AI</span>
            <span>응답 생성 중</span>
          </div>
          <p className={styles.typing}>생각하는 중입니다...</p>
        </article>
      ) : null}
    </div>
  );
};

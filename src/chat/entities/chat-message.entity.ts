import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn
} from 'typeorm';
import { ChatRole, LlamaChatCompletionResponse } from '../chat.types';
import { ChatConversation } from './chat-conversation.entity';

@Entity({ name: 'chat_messages' })
@Index('uk_chat_messages_public_id', ['publicId'], { unique: true })
@Index('idx_chat_messages_conversation_created', ['conversationId', 'createdAt'])
export class ChatMessage {
  @PrimaryGeneratedColumn('increment', {
    type: 'bigint',
    unsigned: true
  })
  id: number;

  @Column({
    name: 'public_id',
    type: 'char',
    length: 36
  })
  publicId: string;

  @Column({
    name: 'conversation_id',
    type: 'bigint',
    unsigned: true
  })
  conversationId: number;

  @Column({
    type: 'enum',
    enum: ['system', 'user', 'assistant']
  })
  role: ChatRole;

  @Column({
    type: 'mediumtext'
  })
  content: string;

  @Column({
    type: 'varchar',
    length: 180,
    nullable: true
  })
  model: string | null;

  @Column({
    name: 'latency_ms',
    type: 'int',
    unsigned: true,
    nullable: true
  })
  latencyMs: number | null;

  @Column({
    name: 'finish_reason',
    type: 'varchar',
    length: 64,
    nullable: true
  })
  finishReason: string | null;

  @Column({
    name: 'raw_response',
    type: 'json',
    nullable: true
  })
  rawResponse: LlamaChatCompletionResponse | null;

  @CreateDateColumn({
    name: 'created_at',
    type: 'timestamp',
    default: () => 'CURRENT_TIMESTAMP'
  })
  createdAt: Date;

  @ManyToOne(() => ChatConversation, (conversation) => conversation.messages, {
    onDelete: 'CASCADE'
  })
  @JoinColumn({
    name: 'conversation_id',
    referencedColumnName: 'id',
    foreignKeyConstraintName: 'fk_chat_messages_conversation'
  })
  conversation: ChatConversation;
}

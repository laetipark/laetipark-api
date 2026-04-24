import { Column, CreateDateColumn, Entity, Index, OneToMany, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';
import { ChatMessage } from './chat-message.entity';

@Entity({ name: 'chat_conversations' })
@Index('uk_chat_conversations_public_id', ['publicId'], { unique: true })
@Index('idx_chat_conversations_client_session_id', ['clientSessionId'])
@Index('idx_chat_conversations_client_nickname', ['clientNickname'])
@Index('idx_chat_conversations_updated_at', ['updatedAt'])
export class ChatConversation {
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
    name: 'client_session_id',
    type: 'varchar',
    length: 128,
    nullable: true
  })
  clientSessionId: string | null;

  @Column({
    name: 'client_nickname',
    type: 'varchar',
    length: 80,
    nullable: true
  })
  clientNickname: string | null;

  @Column({
    type: 'varchar',
    length: 120,
    nullable: true
  })
  title: string | null;

  @Column({
    type: 'varchar',
    length: 180
  })
  model: string;

  @CreateDateColumn({
    name: 'created_at',
    type: 'timestamp',
    default: () => 'CURRENT_TIMESTAMP'
  })
  createdAt: Date;

  @UpdateDateColumn({
    name: 'updated_at',
    type: 'timestamp',
    default: () => 'CURRENT_TIMESTAMP',
    onUpdate: 'CURRENT_TIMESTAMP'
  })
  updatedAt: Date;

  @OneToMany(() => ChatMessage, (message) => message.conversation)
  messages: ChatMessage[];
}

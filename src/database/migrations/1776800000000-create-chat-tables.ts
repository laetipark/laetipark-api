import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateChatTables1776800000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS chat_conversations (
        id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        public_id CHAR(36) NOT NULL,
        client_session_id VARCHAR(128) NULL,
        client_nickname VARCHAR(80) NULL,
        title VARCHAR(120) NULL,
        model VARCHAR(180) NOT NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (id),
        UNIQUE KEY uk_chat_conversations_public_id (public_id),
        KEY idx_chat_conversations_client_session_id (client_session_id),
        KEY idx_chat_conversations_client_nickname (client_nickname),
        KEY idx_chat_conversations_updated_at (updated_at)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS chat_messages (
        id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        public_id CHAR(36) NOT NULL,
        conversation_id BIGINT UNSIGNED NOT NULL,
        role ENUM('system', 'user', 'assistant') NOT NULL,
        content MEDIUMTEXT NOT NULL,
        model VARCHAR(180) NULL,
        latency_ms INT UNSIGNED NULL,
        finish_reason VARCHAR(64) NULL,
        raw_response JSON NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (id),
        UNIQUE KEY uk_chat_messages_public_id (public_id),
        KEY idx_chat_messages_conversation_created (conversation_id, created_at),
        CONSTRAINT fk_chat_messages_conversation
          FOREIGN KEY (conversation_id)
          REFERENCES chat_conversations (id)
          ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE IF EXISTS chat_messages');
    await queryRunner.query('DROP TABLE IF EXISTS chat_conversations');
  }
}

import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddChatConversationClientNickname1776900000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    const hasClientNicknameColumn = await queryRunner.hasColumn('chat_conversations', 'client_nickname');

    if (!hasClientNicknameColumn) {
      await queryRunner.query(`
        ALTER TABLE chat_conversations
          ADD COLUMN client_nickname VARCHAR(80) NULL AFTER client_session_id
      `);
    }

    const table = await queryRunner.getTable('chat_conversations');
    const hasClientNicknameIndex = table?.indices.some((index) => index.name === 'idx_chat_conversations_client_nickname');

    if (!hasClientNicknameIndex) {
      await queryRunner.query(`
        ALTER TABLE chat_conversations
          ADD KEY idx_chat_conversations_client_nickname (client_nickname)
      `);
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    const table = await queryRunner.getTable('chat_conversations');
    const hasClientNicknameIndex = table?.indices.some((index) => index.name === 'idx_chat_conversations_client_nickname');

    if (hasClientNicknameIndex) {
      await queryRunner.query('ALTER TABLE chat_conversations DROP INDEX idx_chat_conversations_client_nickname');
    }

    const hasClientNicknameColumn = await queryRunner.hasColumn('chat_conversations', 'client_nickname');

    if (hasClientNicknameColumn) {
      await queryRunner.query('ALTER TABLE chat_conversations DROP COLUMN client_nickname');
    }
  }
}

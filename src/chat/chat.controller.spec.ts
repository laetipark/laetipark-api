import { ChatController } from './chat.controller';
import { ChatService } from './chat.service';

describe('ChatController', () => {
  it('delegates POST /chat legacy requests to the legacy service method', async () => {
    const chatService = {
      sendLegacyMessage: jest.fn().mockResolvedValue({
        reply: '안녕하세요.',
        message: '안녕하세요.'
      })
    } as unknown as ChatService;
    const controller = new ChatController(chatService);

    await expect(
      controller.sendLegacyMessage({
        message: '안녕',
        history: [{ role: 'assistant', content: '안녕하세요. 채팅 내용은 저장됩니다.' }]
      })
    ).resolves.toEqual({
      reply: '안녕하세요.',
      message: '안녕하세요.'
    });
    expect(chatService.sendLegacyMessage).toHaveBeenCalledWith({
      message: '안녕',
      history: [{ role: 'assistant', content: '안녕하세요. 채팅 내용은 저장됩니다.' }]
    });
  });
});

import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { LegacySendChatMessageDto, SendChatMessageDto } from './dto/send-chat-message.dto';
import { ChatService } from './chat.service';

@Controller('chat')
export class ChatController {
  constructor(private readonly chatService: ChatService) {}

  @Post()
  sendLegacyMessage(@Body() dto: LegacySendChatMessageDto) {
    return this.chatService.sendLegacyMessage(dto);
  }

  @Post('messages')
  sendMessage(@Body() dto: SendChatMessageDto) {
    return this.chatService.sendMessage(dto);
  }

  @Get('conversations/:conversationId/messages')
  getMessages(@Param('conversationId') conversationId: string) {
    return this.chatService.getMessages(conversationId);
  }
}

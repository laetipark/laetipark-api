import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { SendChatMessageDto } from './send-chat-message.dto';

const validateDto = (payload: object) =>
  validateSync(plainToInstance(SendChatMessageDto, payload), {
    whitelist: true,
    forbidNonWhitelisted: true
  });

describe('SendChatMessageDto', () => {
  it('accepts image metadata sent by the web client', () => {
    const errors = validateDto({
      message: '이미지를 설명해줘',
      clientSessionId: 'debug-session',
      images: [
        {
          id: 'sample.png-1777000000000-1024',
          name: 'sample.png',
          mimeType: 'image/png',
          dataUrl: 'data:image/png;base64,iVBORw0KGgo='
        }
      ]
    });

    expect(errors).toHaveLength(0);
  });

  it('rejects unknown image fields', () => {
    const errors = validateDto({
      message: '이미지를 설명해줘',
      images: [
        {
          mimeType: 'image/png',
          dataUrl: 'data:image/png;base64,iVBORw0KGgo=',
          unknownField: 'blocked'
        }
      ]
    });

    expect(errors[0]?.children?.[0]?.children?.[0]?.constraints).toHaveProperty('whitelistValidation');
  });
});

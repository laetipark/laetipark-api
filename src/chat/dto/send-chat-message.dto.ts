import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  ValidateNested
} from 'class-validator';

export class ChatImageDto {
  @IsOptional()
  @IsString()
  @MaxLength(180)
  id?: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(12_000_000)
  url?: string;

  @IsOptional()
  @IsString()
  @MaxLength(12_000_000)
  dataUrl?: string;

  @IsOptional()
  @IsString()
  @MaxLength(12_000_000)
  base64?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  mimeType?: string;
}

export class SendChatMessageDto {
  @IsOptional()
  @IsUUID()
  conversationId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(128)
  clientSessionId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  clientNickname?: string;

  @IsString()
  @MaxLength(8000)
  message!: string;

  @IsOptional()
  @IsString()
  @MaxLength(180)
  model?: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(2)
  temperature?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(1)
  topP?: number;

  @IsOptional()
  @IsInt()
  @Min(32)
  @Max(512)
  maxTokens?: number;

  @IsOptional()
  @IsBoolean()
  enableThinking?: boolean;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(4)
  @IsString({ each: true })
  @MaxLength(12_000_000, { each: true })
  imageUrls?: string[];

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(4)
  @ValidateNested({ each: true })
  @Type(() => ChatImageDto)
  images?: ChatImageDto[];
}

export class LegacySendChatMessageDto {
  @IsOptional()
  @IsString()
  @MaxLength(80)
  clientNickname?: string;

  @IsString()
  @MaxLength(8000)
  message!: string;

  @IsOptional()
  @IsArray()
  history?: unknown[];

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(4)
  @IsString({ each: true })
  @MaxLength(12_000_000, { each: true })
  imageUrls?: string[];

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(4)
  @ValidateNested({ each: true })
  @Type(() => ChatImageDto)
  images?: ChatImageDto[];
}

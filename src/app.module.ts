import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { BlogModule } from './blog/blog.module';
import { ChatModule } from './chat/chat.module';
import { appConfigValidation } from './config/app-config.validation';
import { DatabaseModule } from './database/database.module';
import { HealthModule } from './health/health.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env.local', '.env'],
      validate: appConfigValidation
    }),
    DatabaseModule,
    HealthModule,
    BlogModule,
    ChatModule
  ]
})
export class AppModule {}

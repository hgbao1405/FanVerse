import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { ConfigModule } from './shared/config/config.module';
import { AppConfig } from './shared/config/app-config';
import { HealthModule } from './modules/health/health.module';
import { StructuredLogger } from './shared/logging/structured-logger';
import { AuthModule } from './modules/auth/auth.module';
import { UsersModule } from './modules/identity/users.module';
import { AuditModule } from './modules/audit/audit.module';
import { DatabaseIndexesService } from './shared/database/database-indexes.service';

@Module({
  imports: [
    ConfigModule,
    MongooseModule.forRootAsync({
      imports: [ConfigModule],
      inject: [AppConfig],
      useFactory: (config: AppConfig) => ({
        uri: config.settings.mongoUri,
        dbName: config.settings.mongoDatabase,
        autoIndex: false,
        autoCreate: false,
        serverSelectionTimeoutMS: config.settings.mongoServerSelectionTimeoutMs,
      }),
    }),
    HealthModule,
    AuditModule,
    AuthModule,
    UsersModule,
  ],
  providers: [StructuredLogger, DatabaseIndexesService],
  exports: [StructuredLogger],
})
export class AppModule {}

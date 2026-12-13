import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';
import { AppModule } from './app.module';
import { AppConfig } from './shared/config/app-config';
import { ApiExceptionFilter } from './shared/http/api-exception.filter';
import { StructuredLogger } from './shared/logging/structured-logger';
import { OriginGuard } from './modules/security/security.guards';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule, { bufferLogs: true });
  const config = app.get(AppConfig);
  const logger = app.get(StructuredLogger);
  app.useLogger(logger);
  app.setGlobalPrefix('api/v1');
  app.enableCors({
    credentials: true,
    origin: config.settings.webOrigins,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'X-CSRF-Token', 'X-Request-Id'],
  });
  app.use((request: Request, response: Response, next: NextFunction) => {
    const requestId = randomUUID();
    const startedAt = performance.now();
    response.setHeader('X-Request-Id', requestId);
    request.headers['x-request-id'] = requestId;
    response.on('finish', () => {
      logger.request({
        requestId,
        method: request.method,
        statusCode: response.statusCode,
        durationMs: Math.round(performance.now() - startedAt),
      });
    });
    next();
  });
  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
      whitelist: true,
      forbidNonWhitelisted: true,
      forbidUnknownValues: true,
    }),
  );
  app.useGlobalFilters(new ApiExceptionFilter(logger));
  app.useGlobalGuards(app.get(OriginGuard));
  await app.listen(config.settings.port, '127.0.0.1');
  logger.log({ message: 'FanVerse API started', port: config.settings.port }, 'Bootstrap');
}

void bootstrap().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : 'Unknown bootstrap failure';
  console.error(JSON.stringify({ timestamp: new Date().toISOString(), level: 'fatal', message }));
  process.exitCode = 1;
});

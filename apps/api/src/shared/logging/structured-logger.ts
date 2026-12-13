import { Injectable, LoggerService } from '@nestjs/common';

type LogLevel = 'info' | 'error' | 'warn' | 'debug' | 'verbose' | 'fatal';

@Injectable()
export class StructuredLogger implements LoggerService {
  log(message: unknown, context?: string): void {
    this.write('info', message, context);
  }

  error(message: unknown, stack?: string, context?: string): void {
    this.write('error', message, context, stack);
  }

  warn(message: unknown, context?: string): void {
    this.write('warn', message, context);
  }

  debug(message: unknown, context?: string): void {
    this.write('debug', message, context);
  }

  verbose(message: unknown, context?: string): void {
    this.write('verbose', message, context);
  }

  fatal(message: unknown, context?: string): void {
    this.write('fatal', message, context);
  }

  request(fields: {
    requestId: string;
    method: string;
    statusCode: number;
    durationMs: number;
  }): void {
    this.write('info', fields, 'HTTP');
  }

  private write(level: LogLevel, message: unknown, context?: string, stack?: string): void {
    const entry = {
      timestamp: new Date().toISOString(),
      level,
      ...(context ? { context } : {}),
      message,
      ...(stack ? { stack } : {}),
    };
    const serialized = JSON.stringify(entry);
    if (level === 'error' || level === 'fatal') console.error(serialized);
    else console.log(serialized);
  }
}

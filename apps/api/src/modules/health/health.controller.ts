import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { InjectConnection } from '@nestjs/mongoose';
import { Connection } from 'mongoose';

@Controller('health')
export class HealthController {
  constructor(@InjectConnection() private readonly connection: Connection) {}

  @Get('live')
  live(): { status: 'ok'; service: 'fanverse-api' } {
    return { status: 'ok', service: 'fanverse-api' };
  }

  @Get()
  async ready(): Promise<{ status: 'ok'; checks: { mongodb: 'ok' } }> {
    try {
      if (!this.connection.db) throw new Error('MongoDB connection is not initialized');
      await this.connection.db.admin().command({ ping: 1 });
      return { status: 'ok', checks: { mongodb: 'ok' } };
    } catch {
      throw new ServiceUnavailableException('A required dependency is unavailable.');
    }
  }
}

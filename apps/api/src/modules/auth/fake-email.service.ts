import { Injectable } from '@nestjs/common';
import { appendFile, mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { AppConfig } from '../../shared/config/app-config';

export interface PasswordResetEmail {
  to: string;
  resetUrl: string;
  sentAt: string;
}

@Injectable()
export class FakeEmailService {
  constructor(private readonly config: AppConfig) {}

  async sendPasswordReset(to: string | null | undefined, resetUrl: string): Promise<void> {
    if (this.config.settings.environment === 'production' || !to) return;
    const directory = process.env.FAKE_EMAIL_DIR ?? resolve(process.cwd(), '.fake-mailbox');
    await mkdir(directory, { recursive: true });
    const message: PasswordResetEmail = { to, resetUrl, sentAt: new Date().toISOString() };
    await appendFile(resolve(directory, 'outbox.jsonl'), `${JSON.stringify(message)}\n`, {
      encoding: 'utf8',
      mode: 0o600,
    });
  }
}

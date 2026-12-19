import { Injectable } from '@nestjs/common';
import { appendFile, mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { AppConfig } from '../../shared/config/app-config';

export type FakeEmailMessage =
  | { type: 'PASSWORD_RESET'; to: string; resetUrl: string; sentAt: string }
  | { type: 'EMAIL_VERIFICATION'; to: string; verificationUrl: string; sentAt: string };

@Injectable()
export class FakeEmailService {
  constructor(private readonly config: AppConfig) {}

  async sendPasswordReset(to: string | null | undefined, resetUrl: string): Promise<void> {
    if (this.config.settings.environment === 'production' || !to) return;
    await this.write({ type: 'PASSWORD_RESET', to, resetUrl, sentAt: new Date().toISOString() });
  }

  async sendEmailVerification(to: string, verificationUrl: string): Promise<void> {
    if (this.config.settings.environment === 'production') return;
    await this.write({
      type: 'EMAIL_VERIFICATION',
      to,
      verificationUrl,
      sentAt: new Date().toISOString(),
    });
  }

  private async write(message: FakeEmailMessage): Promise<void> {
    const directory = process.env.FAKE_EMAIL_DIR ?? resolve(process.cwd(), '.fake-mailbox');
    await mkdir(directory, { recursive: true });
    await appendFile(resolve(directory, 'outbox.jsonl'), `${JSON.stringify(message)}\n`, {
      encoding: 'utf8',
      mode: 0o600,
    });
  }
}

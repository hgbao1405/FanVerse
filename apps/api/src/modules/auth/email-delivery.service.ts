import { Injectable } from '@nestjs/common';
import nodemailer from 'nodemailer';
import type { Transporter } from 'nodemailer';
import { AppConfig } from '../../shared/config/app-config';
import { FakeEmailService } from './fake-email.service';

export type EmailDeliveryMode = 'smtp' | 'fake';

@Injectable()
export class EmailDeliveryService {
  private readonly transporter: Transporter | null;

  constructor(
    private readonly config: AppConfig,
    private readonly fakeEmail: FakeEmailService,
  ) {
    const smtp = config.settings.smtp;
    this.transporter = smtp
      ? nodemailer.createTransport({
          host: smtp.host,
          port: smtp.port,
          secure: smtp.secure,
          requireTLS: !smtp.secure,
          auth: { user: smtp.user, pass: smtp.password },
          connectionTimeout: 10_000,
          greetingTimeout: 10_000,
          socketTimeout: 20_000,
          tls: { minVersion: 'TLSv1.2' },
        })
      : null;
  }

  get mode(): EmailDeliveryMode {
    return this.transporter ? 'smtp' : 'fake';
  }

  async sendPasswordReset(
    to: string | null | undefined,
    resetUrl: string,
  ): Promise<EmailDeliveryMode> {
    if (!to) return this.mode;
    if (!this.transporter) {
      await this.fakeEmail.sendPasswordReset(to, resetUrl);
      return 'fake';
    }
    await this.transporter.sendMail({
      from: this.config.settings.smtp!.from,
      to,
      subject: 'Đặt lại mật khẩu FanVerse',
      text: `Bạn đã yêu cầu đặt lại mật khẩu FanVerse. Liên kết chỉ dùng một lần và hết hạn sau 30 phút: ${resetUrl}`,
      html: messageHtml(
        'Đặt lại mật khẩu',
        'Bạn đã yêu cầu đặt lại mật khẩu FanVerse. Liên kết chỉ dùng một lần và hết hạn sau 30 phút.',
        resetUrl,
        'Đặt lại mật khẩu',
      ),
    });
    return 'smtp';
  }

  async sendEmailVerification(to: string, verificationUrl: string): Promise<EmailDeliveryMode> {
    if (!this.transporter) {
      await this.fakeEmail.sendEmailVerification(to, verificationUrl);
      return 'fake';
    }
    await this.transporter.sendMail({
      from: this.config.settings.smtp!.from,
      to,
      subject: 'Xác minh email FanVerse',
      text: `Xác minh địa chỉ email để dùng đăng nhập và khôi phục tài khoản FanVerse. Liên kết hết hạn sau 24 giờ: ${verificationUrl}`,
      html: messageHtml(
        'Xác minh email',
        'Xác minh địa chỉ email để dùng đăng nhập và khôi phục tài khoản FanVerse. Liên kết hết hạn sau 24 giờ.',
        verificationUrl,
        'Xác minh email',
      ),
    });
    return 'smtp';
  }
}

function messageHtml(title: string, description: string, url: string, button: string): string {
  return `<!doctype html><html lang="vi"><body style="font-family:Arial,sans-serif;color:#211c36;line-height:1.6"><main style="max-width:560px;margin:32px auto;padding:28px;border:1px solid #eee8ff;border-radius:16px"><p style="color:#6d28d9;font-weight:700">FANVERSE</p><h1 style="font-size:22px">${title}</h1><p>${description}</p><p><a href="${url}" style="display:inline-block;padding:12px 18px;background:#6d28d9;color:white;text-decoration:none;border-radius:10px;font-weight:700">${button}</a></p><p style="font-size:12px;color:#666">Nếu bạn không yêu cầu thao tác này, hãy bỏ qua email.</p></main></body></html>`;
}

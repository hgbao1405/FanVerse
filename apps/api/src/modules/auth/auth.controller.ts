import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Put,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { AuthService } from './auth.service';
import {
  ChangePasswordDto,
  VerifyEmailDto,
  ForgotPasswordDto,
  LoginDto,
  ResendEmailVerificationDto,
  RegisterDto,
  ResetPasswordDto,
} from './auth.dto';
import { AuthRateLimitGuard, CsrfGuard, SessionAuthGuard } from '../security/security.guards';
import type { AuthenticatedRequest } from '../security/security.types';
import { clearSessionCookie, readSessionCookie, setSessionCookie } from '../security/cookie.util';
import { AppConfig } from '../../shared/config/app-config';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly config: AppConfig,
  ) {}

  @Post('register')
  @UseGuards(AuthRateLimitGuard)
  @HttpCode(HttpStatus.ACCEPTED)
  async register(@Body() body: RegisterDto, @Req() request: Request) {
    const result = await this.auth.register(body, request.header('x-request-id') ?? 'unknown');
    return {
      user: result.user,
      delivery: result.emailDelivery,
      message:
        result.emailDelivery === 'smtp'
          ? 'Account created. Verify your email before signing in.'
          : 'Account created. Verify the email link from the local development mailbox before signing in.',
    };
  }

  @Post('login')
  @UseGuards(AuthRateLimitGuard)
  @HttpCode(HttpStatus.OK)
  async login(@Body() body: LoginDto, @Res({ passthrough: true }) response: Response) {
    const result = await this.auth.login(body.identifier, body.password);
    setSessionCookie(response, result.secrets, this.config.settings.environment === 'production');
    return { user: result.user, csrfToken: result.secrets.csrfToken };
  }

  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  async logout(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    await this.auth.logout(
      readSessionCookie(request.headers.cookie),
      request.header('x-csrf-token'),
    );
    clearSessionCookie(response, this.config.settings.environment === 'production');
  }

  @Get('csrf')
  @UseGuards(SessionAuthGuard)
  async csrf(@Req() request: AuthenticatedRequest) {
    return { csrfToken: await this.auth.issueCsrf(request.auth!) };
  }

  @Post('password/forgot')
  @UseGuards(AuthRateLimitGuard)
  @HttpCode(HttpStatus.ACCEPTED)
  async forgot(@Body() body: ForgotPasswordDto) {
    const delivery = await this.auth.requestPasswordReset(body.identifier);
    return {
      delivery,
      message:
        delivery === 'smtp'
          ? 'If the account can be recovered, reset instructions will be sent to its verified email.'
          : 'If the account can be recovered, reset instructions will be written to the local development mailbox.',
    };
  }

  @Post('email/verification/resend')
  @UseGuards(AuthRateLimitGuard)
  @HttpCode(HttpStatus.ACCEPTED)
  async resendEmailVerification(@Body() body: ResendEmailVerificationDto, @Req() request: Request) {
    const delivery = await this.auth.resendPendingEmailVerification(
      body.username,
      request.header('x-request-id') ?? 'unknown',
    );
    return {
      delivery,
      message:
        delivery === 'smtp'
          ? 'If the account has a pending email, a verification message will be sent.'
          : 'If the account has a pending email, a verification link will be written to the local development mailbox.',
    };
  }

  @Post('password/reset')
  @UseGuards(AuthRateLimitGuard)
  @HttpCode(HttpStatus.NO_CONTENT)
  async reset(@Body() body: ResetPasswordDto, @Req() request: Request): Promise<void> {
    await this.auth.resetPassword(
      body.token,
      body.newPassword,
      request.header('x-request-id') ?? 'unknown',
    );
  }

  @Post('email/verify')
  @UseGuards(AuthRateLimitGuard)
  @HttpCode(HttpStatus.NO_CONTENT)
  async verifyEmail(@Body() body: VerifyEmailDto, @Req() request: Request): Promise<void> {
    await this.auth.verifyEmail(body.token, request.header('x-request-id') ?? 'unknown');
  }
}

@Controller('users/me/password')
@UseGuards(SessionAuthGuard, CsrfGuard)
export class ChangePasswordController {
  constructor(
    private readonly auth: AuthService,
    private readonly config: AppConfig,
  ) {}

  @Put()
  async change(
    @Body() body: ChangePasswordDto,
    @Req() request: AuthenticatedRequest,
    @Res({ passthrough: true }) response: Response,
  ) {
    const result = await this.auth.changePassword(
      request.auth!,
      body,
      request.header('x-request-id') ?? 'unknown',
    );
    setSessionCookie(response, result.secrets, this.config.settings.environment === 'production');
    return { user: result.user, csrfToken: result.secrets.csrfToken };
  }
}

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
  ForgotPasswordDto,
  LoginDto,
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
  @HttpCode(HttpStatus.CREATED)
  async register(@Body() body: RegisterDto, @Res({ passthrough: true }) response: Response) {
    const result = await this.auth.register(body);
    setSessionCookie(response, result.secrets, this.config.settings.environment === 'production');
    return { user: result.user, csrfToken: result.secrets.csrfToken };
  }

  @Post('login')
  @UseGuards(AuthRateLimitGuard)
  @HttpCode(HttpStatus.OK)
  async login(@Body() body: LoginDto, @Res({ passthrough: true }) response: Response) {
    const result = await this.auth.login(body.loginIdentifier, body.password);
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
    await this.auth.requestPasswordReset(body.loginIdentifier);
    return { message: 'If the account can be recovered, reset instructions will be sent.' };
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

import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Patch,
  Put,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Types } from 'mongoose';
import type { AuthenticatedRequest } from '../security/security.types';
import { AuthRateLimitGuard, CsrfGuard, SessionAuthGuard } from '../security/security.guards';
import { EmailVerificationRequestDto, ProfilePatchDto } from '../auth/auth.dto';
import { AuthService } from '../auth/auth.service';
import { UsersService } from './users.service';

@Controller('users/me')
@UseGuards(SessionAuthGuard)
export class UsersController {
  constructor(
    private readonly auth: AuthService,
    private readonly users: UsersService,
  ) {}

  @Get()
  me(@Req() request: AuthenticatedRequest) {
    return this.auth.findCurrentUser(request.auth!);
  }

  @Patch()
  @UseGuards(CsrfGuard)
  async update(@Req() request: AuthenticatedRequest, @Body() body: ProfilePatchDto) {
    const avatarMediaId =
      body.avatarMediaId === undefined
        ? undefined
        : body.avatarMediaId === null
          ? null
          : new Types.ObjectId(body.avatarMediaId);
    return this.users.updateProfile(request.auth!.userId, {
      ...body,
      avatarMediaId,
    });
  }

  @Put('email')
  @UseGuards(CsrfGuard, AuthRateLimitGuard)
  @HttpCode(HttpStatus.ACCEPTED)
  async requestEmailVerification(
    @Req() request: AuthenticatedRequest,
    @Body() body: EmailVerificationRequestDto,
  ) {
    const delivery = await this.auth.requestEmailVerification(
      request.auth!.userId,
      body.email,
      request.header('x-request-id') ?? 'unknown',
    );
    return {
      delivery,
      message:
        delivery === 'smtp'
          ? 'Verification email sent.'
          : 'Verification link written to the local development mailbox.',
    };
  }
}

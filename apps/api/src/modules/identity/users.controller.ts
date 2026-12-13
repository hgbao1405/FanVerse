import { Body, Controller, Get, Patch, Req, UseGuards } from '@nestjs/common';
import { Types } from 'mongoose';
import type { AuthenticatedRequest } from '../security/security.types';
import { CsrfGuard, SessionAuthGuard } from '../security/security.guards';
import { ProfilePatchDto } from '../auth/auth.dto';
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
}

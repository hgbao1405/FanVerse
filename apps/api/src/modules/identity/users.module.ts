import { Module } from '@nestjs/common';
import { IdentityCoreModule } from './identity-core.module';
import { SecurityModule } from '../security/security.module';
import { UsersController } from './users.controller';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [IdentityCoreModule, SecurityModule, AuthModule],
  controllers: [UsersController],
})
export class UsersModule {}

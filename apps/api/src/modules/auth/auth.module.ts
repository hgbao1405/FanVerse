import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AuditModule } from '../audit/audit.module';
import { IdentityCoreModule } from '../identity/identity-core.module';
import { SecurityModule } from '../security/security.module';
import { AuthController, ChangePasswordController } from './auth.controller';
import { AuthService } from './auth.service';
import { FakeEmailService } from './fake-email.service';
import { PasswordHasher } from './password-hasher.service';
import { PASSWORD_RESET_MODEL, PasswordResetSchema } from './password-reset.schema';

@Module({
  imports: [
    IdentityCoreModule,
    SecurityModule,
    AuditModule,
    MongooseModule.forFeature([{ name: PASSWORD_RESET_MODEL, schema: PasswordResetSchema }]),
  ],
  controllers: [AuthController, ChangePasswordController],
  providers: [AuthService, PasswordHasher, FakeEmailService],
  exports: [AuthService],
})
export class AuthModule {}

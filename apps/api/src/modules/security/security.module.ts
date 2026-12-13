import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { IdentityCoreModule } from '../identity/identity-core.module';
import { SESSION_MODEL, SessionSchema } from './session.schema';
import { SessionService } from './session.service';
import { AuthRateLimitGuard, CsrfGuard, OriginGuard, SessionAuthGuard } from './security.guards';

@Module({
  imports: [
    IdentityCoreModule,
    MongooseModule.forFeature([{ name: SESSION_MODEL, schema: SessionSchema }]),
  ],
  providers: [SessionService, OriginGuard, SessionAuthGuard, CsrfGuard, AuthRateLimitGuard],
  exports: [SessionService, OriginGuard, SessionAuthGuard, CsrfGuard, AuthRateLimitGuard],
})
export class SecurityModule {}

import { Module } from '@nestjs/common';
import { AuthGuard, AdminGuard } from './auth.guard.js';
import { TokenService } from './token.service.js';

@Module({
  providers: [TokenService, AuthGuard, AdminGuard],
  exports: [TokenService, AuthGuard, AdminGuard],
})
export class SessionModule {}

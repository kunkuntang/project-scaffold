import { Module } from '@nestjs/common';
import { UsersModule } from '../users/users.module.js';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { SessionModule } from './session.module.js';
import { VerificationService } from './verification.service.js';
import { PasswordResetDeliveryService } from './password-reset-delivery.service.js';

@Module({
  imports: [UsersModule, SessionModule],
  controllers: [AuthController],
  providers: [AuthService, VerificationService, PasswordResetDeliveryService],
})
export class AuthModule {}

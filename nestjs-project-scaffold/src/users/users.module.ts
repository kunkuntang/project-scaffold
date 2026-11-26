import { Module } from '@nestjs/common';
import { UsersController } from './users.controller.js';
import { SessionModule } from '../auth/session.module.js';
import { UsersService } from './users.service.js';
import { PasswordService } from '../auth/password.service.js';

@Module({
  imports: [SessionModule],
  controllers: [UsersController],
  providers: [UsersService, PasswordService],
  exports: [UsersService, PasswordService],
})
export class UsersModule {}

import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiResponse,
  ApiServiceUnavailableResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { MessageResponseDto } from '../app-response.dto.js';
import { UserResponseDto } from '../users/user-response.dto.js';
import { AuthService } from './auth.service.js';
import {
  AccountDto,
  LoginDto,
  LoginResponseDto,
  ResetPasswordDto,
} from './auth.dto.js';
import { RegisterDto } from '../users/user.dto.js';

@ApiTags('认证')
@ApiBadRequestResponse({ description: '请求参数不合法' })
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}
  @Post('register')
  @ApiOperation({
    summary: '注册用户',
    description: '至少提供邮箱或手机号之一。',
  })
  @ApiCreatedResponse({ type: UserResponseDto })
  @ApiConflictResponse({ description: '邮箱或手机号已注册' })
  register(@Body() dto: RegisterDto) {
    return this.auth.register(dto);
  }
  @Post('login')
  @HttpCode(200)
  @ApiOperation({ summary: '登录并获取访问令牌' })
  @ApiOkResponse({ type: LoginResponseDto })
  @ApiUnauthorizedResponse({ description: '账号或密码错误' })
  @ApiForbiddenResponse({ description: '账号已禁用' })
  @ApiResponse({ status: 429, description: '登录尝试过多，账号已锁定' })
  login(@Body() dto: LoginDto) {
    return this.auth.login(dto);
  }
  @Post('forgot-password')
  @HttpCode(200)
  @ApiOperation({ summary: '申请密码重置令牌' })
  @ApiOkResponse({ type: MessageResponseDto })
  @ApiServiceUnavailableResponse({ description: '密码重置发送服务不可用' })
  forgot(@Body() dto: AccountDto) {
    return this.auth.forgotPassword(dto.account);
  }
  @Post('reset-password')
  @HttpCode(200)
  @ApiOperation({ summary: '使用一次性令牌重置密码' })
  @ApiOkResponse({ type: MessageResponseDto })
  @ApiBadRequestResponse({
    description: '请求参数不合法，或重置令牌无效或已过期',
  })
  reset(@Body() dto: ResetPasswordDto) {
    return this.auth.resetPassword(dto);
  }
}

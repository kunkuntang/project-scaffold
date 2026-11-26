import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { MessageResponseDto } from '../app-response.dto.js';
import { UserPageResponseDto, UserResponseDto } from './user-response.dto.js';
import { AdminGuard, AuthGuard } from '../auth/auth.guard.js';
import type { AuthRequest } from '../auth/auth.guard.js';
import { UsersService } from './users.service.js';
import { PaginationDto, RegisterDto, UpdateUserDto } from './user.dto.js';

@ApiTags('用户')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: '缺少访问令牌，或令牌无效或已过期' })
@Controller('users')
@UseGuards(AuthGuard)
export class UsersController {
  constructor(private readonly users: UsersService) {}
  @Get('me')
  @ApiOperation({ summary: '查询当前登录用户' })
  @ApiOkResponse({ type: UserResponseDto })
  me(@Req() request: AuthRequest) {
    return this.users.findOne(request.user.id);
  }
  @Post()
  @UseGuards(AdminGuard)
  @ApiOperation({
    summary: '创建用户',
    description: '至少提供邮箱或手机号之一。',
  })
  @ApiCreatedResponse({ type: UserResponseDto })
  @ApiBadRequestResponse({ description: '请求参数不合法' })
  @ApiForbiddenResponse({ description: '需要管理员权限' })
  @ApiConflictResponse({ description: '邮箱或手机号已注册' })
  create(@Body() dto: RegisterDto) {
    return this.users.create(dto);
  }
  @Get()
  @UseGuards(AdminGuard)
  @ApiOperation({ summary: '分页查询用户' })
  @ApiOkResponse({ type: UserPageResponseDto })
  @ApiBadRequestResponse({ description: '请求参数不合法' })
  @ApiForbiddenResponse({ description: '需要管理员权限' })
  list(@Query() query: PaginationDto) {
    return this.users.findAll(query);
  }
  @Get(':id')
  @UseGuards(AdminGuard)
  @ApiOperation({ summary: '查询用户详情' })
  @ApiOkResponse({ type: UserResponseDto })
  @ApiBadRequestResponse({ description: '请求参数不合法' })
  @ApiForbiddenResponse({ description: '需要管理员权限' })
  @ApiParam({ name: 'id', schema: { type: 'string', format: 'uuid' } })
  @ApiNotFoundResponse({ description: '用户不存在' })
  get(@Param('id', ParseUUIDPipe) id: string) {
    return this.users.findOne(id);
  }
  @Patch(':id')
  @UseGuards(AdminGuard)
  @ApiOperation({ summary: '更新用户' })
  @ApiOkResponse({ type: UserResponseDto })
  @ApiBadRequestResponse({ description: '请求参数不合法' })
  @ApiForbiddenResponse({ description: '需要管理员权限' })
  @ApiParam({ name: 'id', schema: { type: 'string', format: 'uuid' } })
  @ApiNotFoundResponse({ description: '用户不存在' })
  @ApiConflictResponse({ description: '邮箱或手机号已注册' })
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateUserDto) {
    return this.users.update(id, dto);
  }
  @Delete(':id')
  @UseGuards(AdminGuard)
  @ApiOperation({ summary: '删除用户' })
  @ApiOkResponse({ type: MessageResponseDto })
  @ApiBadRequestResponse({ description: '请求参数不合法' })
  @ApiForbiddenResponse({ description: '需要管理员权限' })
  @ApiParam({ name: 'id', schema: { type: 'string', format: 'uuid' } })
  @ApiNotFoundResponse({ description: '用户不存在' })
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.users.remove(id);
  }
}

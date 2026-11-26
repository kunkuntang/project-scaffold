import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request } from 'express';
import { PrismaService } from '../prisma/prisma.service.js';
import { TokenService } from './token.service.js';

export type AuthRequest = Request & { user: { id: string; role: string } };
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly tokens: TokenService,
    private readonly prisma: PrismaService,
  ) {}
  async canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<AuthRequest>();
    const match = /^Bearer (\S+)$/i.exec(request.headers.authorization ?? '');
    if (!match) throw new UnauthorizedException('请先登录');
    try {
      const payload = await this.tokens.verify(match[1]);
      if (!payload.sub) throw new Error('Missing subject');
      const user = await this.prisma.user.findUnique({
        where: { id: payload.sub },
      });
      if (
        !user ||
        user.status !== 'ACTIVE' ||
        user.tokenVersion !== payload.version
      )
        throw new Error('Invalid session');
      request.user = { id: user.id, role: user.role };
      return true;
    } catch {
      throw new UnauthorizedException('登录凭据无效或已过期');
    }
  }
}
@Injectable()
export class AdminGuard implements CanActivate {
  canActivate(context: ExecutionContext) {
    if (context.switchToHttp().getRequest<AuthRequest>().user?.role !== 'ADMIN')
      throw new ForbiddenException('需要管理员权限');
    return true;
  }
}

import {
  BadRequestException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { createHash, randomBytes } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service.js';
import { UsersService } from '../users/users.service.js';
import { RegisterDto } from '../users/user.dto.js';
import { PasswordService } from './password.service.js';
import { TokenService } from './token.service.js';
import { VerificationService } from './verification.service.js';
import { PasswordResetDeliveryService } from './password-reset-delivery.service.js';
import { LoginDto, ResetPasswordDto } from './auth.dto.js';

const LOCK_MS = 3 * 60 * 60 * 1000;
const resetMessage = { message: '若账号存在，将发送密码重置凭据' };
const hashToken = (token: string) =>
  createHash('sha256').update(token).digest('hex');
const accountWhere = (account: string) =>
  account.includes('@')
    ? { email: account.trim().toLowerCase() }
    : { phone: account.trim() };

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly users: UsersService,
    private readonly passwords: PasswordService,
    private readonly tokens: TokenService,
    private readonly verification: VerificationService,
    private readonly delivery: PasswordResetDeliveryService,
  ) {}
  register(dto: RegisterDto) {
    this.verification.verifyRegistration(
      dto.phone,
      dto.email,
      dto.verificationCode,
    );
    return this.users.create(dto);
  }
  async login(dto: LoginDto) {
    const result = await this.prisma.$transaction(
      async (tx) => {
        const found = await tx.user.findUnique({
          where: accountWhere(dto.account),
        });
        if (!found) return { kind: 'invalid' } as const;
        // Row lock makes counters and lock state consistent across concurrent instances.
        await tx.$queryRaw`SELECT id FROM users WHERE id = ${found.id} FOR UPDATE`;
        const user = await tx.user.findUniqueOrThrow({
          where: { id: found.id },
        });
        const now = new Date();
        if (user.status !== 'ACTIVE') return { kind: 'disabled' } as const;
        if (user.lockedUntil && user.lockedUntil > now)
          return { kind: 'locked', until: user.lockedUntil } as const;
        if (!(await this.passwords.verify(dto.password, user.passwordHash))) {
          const attempts =
            (user.lockedUntil ? 0 : user.failedLoginAttempts) + 1;
          const until = attempts > 5 ? new Date(now.getTime() + LOCK_MS) : null;
          await tx.user.update({
            where: { id: user.id },
            data: { failedLoginAttempts: attempts, lockedUntil: until },
          });
          return until
            ? ({ kind: 'locked', until } as const)
            : ({ kind: 'invalid' } as const);
        }
        await tx.user.update({
          where: { id: user.id },
          data: { failedLoginAttempts: 0, lockedUntil: null },
        });
        return { kind: 'ok', user } as const;
      },
      { timeout: 15000, isolationLevel: 'ReadCommitted' },
    );
    // Throw outside the transaction so failed-attempt updates are committed.
    if (result.kind === 'locked')
      throw new HttpException(
        {
          message: '密码错误超过5次，账号锁定3小时',
          lockedUntil: result.until,
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    if (result.kind === 'disabled') throw new ForbiddenException('账号已禁用');
    if (result.kind !== 'ok') throw new UnauthorizedException('账号或密码错误');
    return {
      accessToken: await this.tokens.sign(
        result.user.id,
        result.user.tokenVersion,
      ),
      tokenType: 'Bearer',
      expiresIn: 7200,
      user: await this.users.findOne(result.user.id),
    };
  }
  async forgotPassword(account: string) {
    this.delivery.assertConfigured();
    const user = await this.prisma.user.findUnique({
      where: accountWhere(account),
    });
    if (!user || user.status !== 'ACTIVE') return resetMessage;
    const token = randomBytes(32).toString('hex');
    const tokenHash = hashToken(token);
    const created = await this.prisma.$transaction(
      async (tx) => {
        await tx.$queryRaw`SELECT id FROM users WHERE id = ${user.id} FOR UPDATE`;
        const recent = await tx.passwordResetToken.findFirst({
          where: {
            userId: user.id,
            createdAt: { gt: new Date(Date.now() - 60000) },
          },
        });
        if (recent) return false;
        await tx.passwordResetToken.deleteMany({ where: { userId: user.id } });
        await tx.passwordResetToken.create({
          data: {
            userId: user.id,
            tokenHash,
            expiresAt: new Date(Date.now() + 15 * 60000),
          },
        });
        return true;
      },
      { isolationLevel: 'ReadCommitted', timeout: 15000 },
    );
    if (created) {
      try {
        await this.delivery.send(account, token);
      } catch (error) {
        await this.prisma.passwordResetToken.deleteMany({
          where: { tokenHash },
        });
        throw error;
      }
    }
    return resetMessage;
  }
  async resetPassword(dto: ResetPasswordDto) {
    const tokenHash = hashToken(dto.token);
    const passwordHash = await this.passwords.hash(dto.password);
    const changed = await this.prisma.$transaction(
      async (tx) => {
        const token = await tx.passwordResetToken.findUnique({
          where: { tokenHash },
        });
        if (!token) return false;
        await tx.$queryRaw`SELECT id FROM users WHERE id = ${token.userId} FOR UPDATE`;
        const current = await tx.passwordResetToken.findUnique({
          where: { tokenHash },
        });
        if (!current || current.expiresAt <= new Date()) return false;
        await tx.user.update({
          where: { id: token.userId },
          data: { passwordHash, tokenVersion: { increment: 1 } },
        });
        // Password recovery does not bypass an active three-hour login lock.
        await tx.passwordResetToken.deleteMany({
          where: { userId: token.userId },
        });
        return true;
      },
      { isolationLevel: 'ReadCommitted', timeout: 15000 },
    );
    if (!changed) throw new BadRequestException('重置凭据无效或已过期');
    return { message: '密码已重置，请重新登录' };
  }
}

import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { PasswordService } from '../auth/password.service.js';
import { PaginationDto, RegisterDto, UpdateUserDto } from './user.dto.js';
import { publicUserSelect } from './user.select.js';

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly passwords: PasswordService,
  ) {}
  async create(dto: RegisterDto) {
    const { password, verificationCode: _code, ...profile } = dto;
    try {
      return await this.prisma.user.create({
        data: { ...profile, passwordHash: await this.passwords.hash(password) },
        select: publicUserSelect,
      });
    } catch (error) {
      this.rethrow(error);
    }
  }
  async findAll({ page, pageSize }: PaginationDto) {
    const [items, total] = await this.prisma.$transaction([
      this.prisma.user.findMany({
        skip: (page - 1) * pageSize,
        take: pageSize,
        orderBy: { createdAt: 'desc' },
        select: publicUserSelect,
      }),
      this.prisma.user.count(),
    ]);
    return { items, total, page, pageSize };
  }
  async findOne(id: string) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: publicUserSelect,
    });
    if (!user) throw new NotFoundException('用户不存在');
    return user;
  }
  async update(id: string, dto: UpdateUserDto) {
    const { name, gender, age, email, phone, status } = dto;
    try {
      return await this.prisma.user.update({
        where: { id },
        data: {
          name,
          gender,
          age,
          email,
          phone,
          status,
          ...(dto.status || dto.email || dto.phone
            ? { tokenVersion: { increment: 1 } }
            : {}),
        },
        select: publicUserSelect,
      });
    } catch (error) {
      this.rethrow(error);
    }
  }
  async remove(id: string) {
    try {
      await this.prisma.user.delete({ where: { id } });
      return { message: '删除成功' };
    } catch (error) {
      this.rethrow(error);
    }
  }
  private rethrow(error: unknown): never {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === 'P2002')
        throw new ConflictException('手机号或邮箱已注册');
      if (error.code === 'P2025') throw new NotFoundException('用户不存在');
    }
    throw error;
  }
}

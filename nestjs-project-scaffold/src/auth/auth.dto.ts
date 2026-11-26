import { ApiProperty } from '@nestjs/swagger';
import { IsString, Matches, MaxLength, MinLength } from 'class-validator';
import { UserResponseDto } from '../users/user-response.dto.js';

export class AccountDto {
  @ApiProperty({ description: '手机号或邮箱', minLength: 3, maxLength: 254 })
  @IsString()
  @MinLength(3)
  @MaxLength(254)
  account: string;
}
export class LoginDto extends AccountDto {
  @ApiProperty({ format: 'password', minLength: 1, maxLength: 128 })
  @IsString()
  @MinLength(1)
  @MaxLength(128)
  password: string;
}
export class ResetPasswordDto {
  @ApiProperty({ pattern: '^[a-f0-9]{64}$', description: '一次性密码重置令牌' })
  @Matches(/^[a-f0-9]{64}$/)
  token: string;
  @ApiProperty({ format: 'password', minLength: 8, maxLength: 128 })
  @IsString()
  @MinLength(8)
  @MaxLength(128)
  password: string;
}

export class LoginResponseDto {
  @ApiProperty({ description: '用于访问受保护接口的 JWT' })
  accessToken: string;

  @ApiProperty({ enum: ['Bearer'] })
  tokenType: string;

  @ApiProperty({ type: 'integer', description: '有效期（秒）', example: 7200 })
  expiresIn: number;

  @ApiProperty({ type: UserResponseDto })
  user: UserResponseDto;
}

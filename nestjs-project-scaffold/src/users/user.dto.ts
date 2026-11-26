import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsEmail,
  IsEnum,
  IsInt,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
} from 'class-validator';
import { AccountStatus, Gender } from '../generated/prisma/enums.js';

export class ProfileDto {
  @ApiPropertyOptional({ minLength: 1, maxLength: 100 })
  @ValidateIf((_object, value: unknown) => value !== undefined)
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  name?: string;
  @ValidateIf((_object, value: unknown) => value !== undefined)
  @ApiPropertyOptional({ enum: Gender })
  @IsEnum(Gender)
  gender?: Gender;
  @ValidateIf((_object, value: unknown) => value !== undefined)
  @IsInt()
  @ApiPropertyOptional({ type: 'integer', minimum: 0, maximum: 150 })
  @Min(0)
  @Max(150)
  age?: number;
}
export class RegisterDto extends ProfileDto {
  // At least one contact is required; when both are supplied both are validated.
  @ValidateIf(
    (o: RegisterDto) => o.email !== undefined || o.phone === undefined,
  )
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsEmail()
  @MaxLength(254)
  @ApiPropertyOptional({ format: 'email', maxLength: 254 })
  email?: string;
  @ValidateIf(
    (o: RegisterDto) => o.phone !== undefined || o.email === undefined,
  )
  @Matches(/^\+?[1-9]\d{6,14}$/)
  @ApiPropertyOptional({ pattern: '^\\+?[1-9]\\d{6,14}$' })
  phone?: string;
  @ApiProperty({ format: 'password', minLength: 8, maxLength: 128 })
  @IsString()
  @MinLength(8)
  @MaxLength(128)
  password: string;
  @ValidateIf((_object, value: unknown) => value !== undefined)
  @IsString()
  @MaxLength(20)
  @ApiPropertyOptional({ maxLength: 20 })
  verificationCode?: string;
}
export class UpdateUserDto extends ProfileDto {
  @ApiPropertyOptional({ format: 'email', maxLength: 254 })
  @ValidateIf((_object, value: unknown) => value !== undefined)
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsEmail()
  @MaxLength(254)
  email?: string;
  @ValidateIf((_object, value: unknown) => value !== undefined)
  @Matches(/^\+?[1-9]\d{6,14}$/)
  @ApiPropertyOptional({ pattern: '^\\+?[1-9]\\d{6,14}$' })
  phone?: string;
  @ValidateIf((_object, value: unknown) => value !== undefined)
  @ApiPropertyOptional({ enum: AccountStatus })
  @IsEnum(AccountStatus)
  status?: AccountStatus;
}
export class PaginationDto {
  @ValidateIf((_object, value: unknown) => value !== undefined)
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @ApiPropertyOptional({ type: 'integer', minimum: 1, default: 1 })
  page = 1;
  @ValidateIf((_object, value: unknown) => value !== undefined)
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  @ApiPropertyOptional({
    type: 'integer',
    minimum: 1,
    maximum: 100,
    default: 20,
  })
  pageSize = 20;
}

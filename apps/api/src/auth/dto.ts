import { Transform } from 'class-transformer';
import { IsEmail, IsString, Length, Matches } from 'class-validator';
import { DATABASE_TEXT } from '../validation/database-text.js';
import { ApiProperty } from '@nestjs/swagger';

export class LoginDto {
  @ApiProperty({ example: 'demo@example.test' })
  @Transform(({ value }) => typeof value === 'string' ? value.trim().toLowerCase() : value)
  @IsEmail() @Length(3, 254)
  email!: string;
  @ApiProperty({ minLength: 12, maxLength: 128, format: 'password' })
  @IsString() @Length(12, 128)
  password!: string;
}
export class RegisterDto extends LoginDto {
  @ApiProperty({ example: 'Demo User' })
  @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
  @IsString() @Length(2, 80) @Matches(DATABASE_TEXT, { message: 'Texto incompatible con PostgreSQL' })
  displayName!: string;
}

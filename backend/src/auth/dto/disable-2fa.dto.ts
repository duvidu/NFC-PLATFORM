import {
  IsIn,
  IsString,
  MaxLength,
  MinLength,
  Matches,
} from 'class-validator';

export class DisableTwoFactorDto {
  @IsString()
  @MinLength(1)
  @MaxLength(72)
  currentPassword: string;

  @IsIn(['TOTP', 'EMAIL'])
  method: 'TOTP' | 'EMAIL';

  @IsString()
  @Matches(/^\d{6}$/)
  code: string;
}
import {
  IsIn,
  IsString,
  Length,
  Matches,
} from 'class-validator';

export class VerifyTwoFactorDto {
  @IsString()
  challengeToken: string;

  @IsIn(['TOTP', 'EMAIL'])
  method: 'TOTP' | 'EMAIL';

  @IsString()
  @Matches(/^\d{6}$/)
  code: string;
}
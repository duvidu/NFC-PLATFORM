import {
  IsEmail,
  IsString,
  Length,
  MinLength,
  MaxLength,
  Matches,
} from 'class-validator';

export class ResetPasswordDto {
  @IsEmail()
  email: string;

  @IsString()
  @Length(6, 6)
  @Matches(/^[0-9]{6}$/)
  code: string;

  @IsString()
  @MinLength(12)
  @MaxLength(72)
  @Matches(
    /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).+$/,
    {
      message:
        'Password must contain uppercase, lowercase, number and symbol.',
    },
  )
  newPassword: string;

  @IsString()
  confirmNewPassword: string;
}
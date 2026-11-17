
import {
  IsEmail,
  IsOptional,
  IsString,
  IsUrl,
  MaxLength,
  ValidateIf,
} from 'class-validator';

export class UpdateMyProfileDto {
  @IsOptional()
  @IsString()
  @MaxLength(100)
  fullName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  jobTitle?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  companyName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(160)
  description?: string;

  @IsOptional()
  @IsString()
  phoneNumber?: string;

  @IsOptional()
  @IsString()
  whatsappNumber?: string;

  @ValidateIf(
    (_object, value) =>
      value !== undefined && value !== '',
  )
  @IsEmail()
  profileEmail?: string;

  @ValidateIf(
    (_object, value) =>
      value !== undefined && value !== '',
  )
  @IsUrl({ require_protocol: true })
  website?: string;

  // JSON string containing social media links
  @IsOptional()
  @IsString()
  socialLinks?: string;
}

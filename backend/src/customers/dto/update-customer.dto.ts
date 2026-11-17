
import {
  IsEmail,
  IsOptional,
  IsString,
  MaxLength,
  IsUrl,
} from 'class-validator';

export class UpdateCustomerDto {
  // Account information
  @IsOptional()
  @IsEmail()
  email?: string;

  @IsOptional()
  @IsString()
  @MaxLength(30)
  username?: string;

  // Professional information
  @IsOptional()
  @IsString()
  @MaxLength(100)
  fullName?: string;

  @IsOptional()
  @IsString()
  jobTitle?: string;

  @IsOptional()
  @IsString()
  companyName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(160)
  description?: string;

  // Contact information
  @IsOptional()
  @IsString()
  phoneNumber?: string;

  @IsOptional()
  @IsString()
  whatsappNumber?: string;

  @IsOptional()
  @IsEmail()
  profileEmail?: string;

  @IsOptional()
  @IsUrl({ require_protocol: true })
  website?: string;

  // Social media links (JSON string)
  @IsOptional()
  @IsString()
  socialLinks?: string;

  // Profile publishing settings
  @IsOptional()
  @IsString()
  isPublished?: string;

  @IsOptional()
  @IsString()
  isVerified?: string;
}

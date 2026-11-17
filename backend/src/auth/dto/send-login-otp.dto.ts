import { IsString, MinLength } from 'class-validator';

export class SendLoginOtpDto {
  @IsString()
  @MinLength(20)
  challengeToken: string;
}
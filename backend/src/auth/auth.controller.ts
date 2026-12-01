
import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Patch,
  UseGuards,
} from '@nestjs/common';

import { AuthService } from './auth.service.js';

import { LoginDto } from './dto/login.dto.js';
import { ChangePasswordDto } from './dto/change-password.dto.js';
import { VerifyTwoFactorDto } from './dto/verify-2fa.dto.js';
import { SendLoginOtpDto } from './dto/send-login-otp.dto.js';
import { TotpSetupDto } from './dto/totp-setup.dto.js';
import { VerifyCodeDto } from './dto/verify-code.dto.js';
import { DisableTwoFactorDto } from './dto/disable-2fa.dto.js';

import { JwtAuthGuard } from './guards/jwt-auth.guard.js';
import { RolesGuard } from './guards/roles.guard.js';

import { CurrentUser } from './decorators/current-user.decorator.js';
import { Roles } from './decorators/roles.decorator.js';

import { ForgotPasswordDto } from './dto/forgot-password.dto.js';
import { ResetPasswordDto } from './dto/reset-password.dto.js';

import {
  ValidationPipe,
} from '@nestjs/common';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
  ) {}

  // Normal login
  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(@Body() dto: LoginDto) {
    return this.authService.login(dto);
  }

  // Send login email OTP
  @Post('2fa/login/email/send')
  @HttpCode(HttpStatus.OK)
  async sendLoginOtp(
    @Body() dto: SendLoginOtpDto,
  ) {
    return this.authService.sendLoginOtp(
      dto.challengeToken,
    );
  }

  // Verify second factor
  @Post('2fa/login/verify')
  @HttpCode(HttpStatus.OK)
  async verifyTwoFactor(
    @Body() dto: VerifyTwoFactorDto,
  ) {
    return this.authService.verifyTwoFactorLogin(dto);
  }

  // All endpoints below require authenticated Super Admin
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  @Get('2fa/status')
  async getTwoFactorStatus(
    @CurrentUser() user: any,
  ) {
    return this.authService.getTwoFactorStatus(
      user.id,
    );
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  @Post('2fa/totp/setup')
  async setupTotp(
    @CurrentUser() user: any,
    @Body() dto: TotpSetupDto,
  ) {
    return this.authService.setupTotp(
      user.id,
      dto.currentPassword,
    );
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  @Post('2fa/totp/enable')
  async enableTotp(
    @CurrentUser() user: any,
    @Body() dto: VerifyCodeDto,
  ) {
    return this.authService.enableTotp(
      user.id,
      dto.code,
    );
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  @Post('2fa/email/setup/send')
  async startEmailSetup(
    @CurrentUser() user: any,
    @Body() dto: TotpSetupDto,
  ) {
    return this.authService.startEmailSetup(
      user.id,
      dto.currentPassword,
    );
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  @Post('2fa/email/setup/verify')
  async verifyEmailSetup(
    @CurrentUser() user: any,
    @Body() dto: VerifyCodeDto,
  ) {
    return this.authService.verifyEmailSetup(
      user.id,
      dto.code,
    );
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  @Post('2fa/disable/email/send')
  async sendDisableEmailOtp(
    @CurrentUser() user: any,
    @Body() dto: TotpSetupDto,
  ) {
    return this.authService.sendDisableEmailOtp(
      user.id,
      dto.currentPassword,
    );
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  @Patch('2fa/disable')
  async disableTwoFactor(
    @CurrentUser() user: any,
    @Body() dto: DisableTwoFactorDto,
  ) {
    return this.authService.disableTwoFactor(
      user.id,
      dto,
    );
  }

  // Existing authenticated user endpoint
  @Get('me')
  @UseGuards(JwtAuthGuard)
  async getProfile(@CurrentUser() user: any) {
    return {
      message: 'User authenticated successfully',
      user,
    };
  }

  // Existing password change endpoint
  @Patch('change-password')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  async changePassword(
    @CurrentUser() user: any,
    @Body(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    )
    dto: ChangePasswordDto,
  ) {
    return this.authService.changeSuperAdminPassword(
      user.id,
      dto,
    );
  }

  // FORGOT PASSWORD - CUSTOMER AND SUPER ADMIN
@Post('forgot-password')
@HttpCode(HttpStatus.OK)
async forgotPassword(
  @Body(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  )
  dto: ForgotPasswordDto,
) {
  return this.authService.forgotPassword(dto.email);
}

// RESET PASSWORD - CUSTOMER AND SUPER ADMIN
@Post('reset-password')
@HttpCode(HttpStatus.OK)
async resetPassword(
  @Body(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  )
  dto: ResetPasswordDto,
) {
  return this.authService.resetPassword(dto);
}
}

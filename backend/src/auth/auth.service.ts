
import {
  Injectable,
  UnauthorizedException,
  BadRequestException,
  ForbiddenException,
  HttpException,
  HttpStatus,
} from '@nestjs/common';

import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';

import * as bcrypt from 'bcrypt';
import * as speakeasy from 'speakeasy';

import {
  createHmac,
  randomInt,
  timingSafeEqual,
} from 'crypto';

import * as QRCode from 'qrcode';

import { PrismaService } from '../prisma/prisma.service.js';
import { LoginDto } from './dto/login.dto.js';
import { ChangePasswordDto } from './dto/change-password.dto.js';

import { CryptoService } from './crypto.service.js';
import { EmailOtpService } from './email-otp.service.js';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
    private readonly crypto: CryptoService,
    private readonly emailService: EmailOtpService,
  ) {}

  // ==================================================
  // COMMON OTP FUNCTIONS
  // ==================================================

  private hashOtp(code: string): string {
    return createHmac(
      'sha256',
      this.config.getOrThrow<string>('JWT_SECRET'),
    )
      .update(code)
      .digest('hex');
  }

  private safeCompare(a: string, b: string): boolean {
    const left = Buffer.from(a, 'hex');
    const right = Buffer.from(b, 'hex');

    return (
      left.length === right.length &&
      timingSafeEqual(left, right)
    );
  }

  // ==================================================
  // SUPER ADMIN VALIDATION
  // ==================================================

  private async getAdmin(userId: string) {
    const admin = await this.prisma.user.findFirst({
      where: {
        id: userId,
        role: 'SUPER_ADMIN',
        isActive: true,
      },
    });

    if (!admin) {
      throw new ForbiddenException(
        'Super Admin account not found',
      );
    }

    return admin;
  }

  private async checkPassword(
    user: { passwordHash: string },
    password: string,
  ) {
    const valid = await bcrypt.compare(
      password,
      user.passwordHash,
    );

    if (!valid) {
      throw new UnauthorizedException(
        'Current password is incorrect',
      );
    }
  }

  // ==================================================
  // ACCESS TOKEN GENERATION
  // ==================================================

  private async issueAccessToken(user: any) {
    const payload = {
      sub: user.id,
      email: user.email,
      role: user.role,
      tokenUse: 'ACCESS',
    };

    const accessToken = await this.jwtService.signAsync(
      payload,
      { expiresIn: '15m' },
    );

    await this.prisma.user.update({
      where: { id: user.id },
      data: {
        lastLoginAt: new Date(),
      },
    });

    return {
      message: 'Login successful',
      accessToken,
      user: {
        id: user.id,
        email: user.email,
        username: user.username,
        role: user.role,
      },
    };
  }

  // ==================================================
  // LOGIN
  // ==================================================

  async login(dto: LoginDto) {
    const email = dto.email.trim().toLowerCase();

    const user = await this.prisma.user.findUnique({
      where: { email },
    });

    if (!user) {
      throw new UnauthorizedException(
        'Invalid email or password',
      );
    }

    if (!user.isActive) {
      throw new UnauthorizedException(
        'Your account is inactive',
      );
    }

    const valid = await bcrypt.compare(
      dto.password,
      user.passwordHash,
    );

    if (!valid) {
      throw new UnauthorizedException(
        'Invalid email or password',
      );
    }

    // CUSTOMER: EMAIL OTP IS MANDATORY.

    if (user.role === 'CUSTOMER') {
      const challengeToken =
        await this.jwtService.signAsync(
          {
            sub: user.id,
            role: user.role,
            tokenUse: 'MFA_CHALLENGE',
          },
          { expiresIn: '5m' },
        );

      await this.createEmailOtp(user, 'LOGIN');

      return {
        requiresTwoFactor: true,
        challengeToken,
        methods: ['EMAIL'],
        message:
          'A verification code has been sent to your registered email.',
      };
    }

    // SUPER ADMIN: 2FA IS OPTIONAL.

    if (user.role !== 'SUPER_ADMIN') {
      throw new ForbiddenException(
        'Unauthorized account role',
      );
    }

    if (
      !user.twoFactorEnabled ||
      (!user.totpEnabled && !user.emailOtpEnabled)
    ) {
      return this.issueAccessToken(user);
    }

    const challengeToken =
      await this.jwtService.signAsync(
        {
          sub: user.id,
          role: user.role,
          tokenUse: 'MFA_CHALLENGE',
        },
        { expiresIn: '5m' },
      );

    return {
      requiresTwoFactor: true,
      challengeToken,
      methods: [
        ...(user.totpEnabled ? ['TOTP'] : []),
        ...(user.emailOtpEnabled ? ['EMAIL'] : []),
      ],
    };
  }

  // ==================================================
  // VALIDATE MFA LOGIN CHALLENGE
  // ==================================================

  private async validateChallenge(token: string) {
    try {
      const payload =
        await this.jwtService.verifyAsync(token);

      if (
        payload.tokenUse !== 'MFA_CHALLENGE' ||
        !payload.sub ||
        !['SUPER_ADMIN', 'CUSTOMER'].includes(
          payload.role,
        )
      ) {
        throw new Error('Invalid challenge');
      }

      if (payload.role === 'CUSTOMER') {
        const customer =
          await this.prisma.user.findFirst({
            where: {
              id: payload.sub,
              role: 'CUSTOMER',
              isActive: true,
            },
          });

        if (!customer) {
          throw new Error('Customer not found');
        }

        return customer;
      }

      return await this.getAdmin(payload.sub);
    } catch {
      throw new UnauthorizedException(
        'Verification session expired. Please log in again.',
      );
    }
  }

  // ==================================================
  // CREATE LOGIN EMAIL OTP
  // ==================================================

  private async createEmailOtp(
    user: any,
    purpose: string,
  ) {
    const now = Date.now();

    if (
      user.emailOtpLastSentAt &&
      now - user.emailOtpLastSentAt.getTime() < 60_000
    ) {
      throw new HttpException(
        'Please wait 60 seconds before requesting another code.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const code = randomInt(0, 1_000_000)
      .toString()
      .padStart(6, '0');

    await this.emailService.sendOtp(
      user.email,
      code,
    );

    await this.prisma.user.update({
      where: { id: user.id },
      data: {
        emailOtpHash: this.hashOtp(code),
        emailOtpExpiresAt: new Date(
          now + 5 * 60_000,
        ),
        emailOtpPurpose: purpose,
        emailOtpAttempts: 0,
        emailOtpLastSentAt: new Date(now),
      },
    });

    return {
      message:
        'Verification code sent to your registered email.',
    };
  }

  // ==================================================
  // VERIFY EMAIL OTP
  // ==================================================

  private async verifyEmailOtp(
    user: any,
    code: string,
    purpose: string,
  ) {
    const current =
      await this.prisma.user.findUnique({
        where: { id: user.id },
      });

    if (
      !current ||
      !current.emailOtpHash ||
      !current.emailOtpExpiresAt ||
      current.emailOtpPurpose !== purpose
    ) {
      throw new UnauthorizedException(
        'No valid verification code. Request a new code.',
      );
    }

    if (
      current.emailOtpExpiresAt.getTime() <
      Date.now()
    ) {
      throw new UnauthorizedException(
        'Verification code has expired.',
      );
    }

    if (current.emailOtpAttempts >= 5) {
      throw new HttpException(
        'Too many incorrect attempts. Request a new code.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const correct = this.safeCompare(
      current.emailOtpHash,
      this.hashOtp(code),
    );

    if (!correct) {
      await this.prisma.user.update({
        where: { id: user.id },
        data: {
          emailOtpAttempts: {
            increment: 1,
          },
        },
      });

      throw new UnauthorizedException(
        'Incorrect verification code.',
      );
    }

    await this.prisma.user.update({
      where: { id: user.id },
      data: {
        emailOtpHash: null,
        emailOtpExpiresAt: null,
        emailOtpPurpose: null,
        emailOtpAttempts: 0,
      },
    });
  }

  // ==================================================
  // FORGOT PASSWORD - SEND RESET OTP
  // CUSTOMER AND SUPER ADMIN
  // ==================================================

  async forgotPassword(email: string) {
    const normalizedEmail = email.trim().toLowerCase();

    const genericResponse = {
      message:
        'If an account exists with this email address, a password reset verification code will be sent.',
    };

    const user = await this.prisma.user.findUnique({
      where: {
        email: normalizedEmail,
      },
    });

    // Do not reveal whether an account exists.

    if (
      !user ||
      !user.isActive ||
      !['CUSTOMER', 'SUPER_ADMIN'].includes(
        user.role,
      )
    ) {
      return genericResponse;
    }

    const now = Date.now();

    // Resend restriction.

    if (
      user.emailOtpLastSentAt &&
      now - user.emailOtpLastSentAt.getTime() <
        60_000
    ) {
      return genericResponse;
    }

    const code = randomInt(0, 1_000_000)
      .toString()
      .padStart(6, '0');

    // Send password reset email.

    await this.emailService.sendPasswordResetOtp(
      user.email,
      code,
    );

    // Save only the hashed OTP.

    await this.prisma.user.update({
      where: {
        id: user.id,
      },
      data: {
        emailOtpHash: this.hashOtp(code),
        emailOtpExpiresAt: new Date(
          now + 5 * 60_000,
        ),
        emailOtpPurpose: 'PASSWORD_RESET',
        emailOtpAttempts: 0,
        emailOtpLastSentAt: new Date(now),
      },
    });

    return genericResponse;
  }

  // ==================================================
  // RESET PASSWORD - CUSTOMER AND SUPER ADMIN
  // ==================================================

  async resetPassword(dto: {
    email: string;
    code: string;
    newPassword: string;
    confirmNewPassword: string;
  }) {
    const email = dto.email.trim().toLowerCase();

    if (
      dto.newPassword !== dto.confirmNewPassword
    ) {
      throw new BadRequestException(
        'New passwords do not match.',
      );
    }

    if (dto.newPassword.length < 12) {
      throw new BadRequestException(
        'Password must contain at least 12 characters.',
      );
    }

    if (
      Buffer.byteLength(dto.newPassword, 'utf8') > 72
    ) {
      throw new BadRequestException(
        'Password must not exceed 72 bytes.',
      );
    }

    if (
      !/[A-Z]/.test(dto.newPassword) ||
      !/[a-z]/.test(dto.newPassword) ||
      !/[0-9]/.test(dto.newPassword) ||
      !/[^A-Za-z0-9]/.test(dto.newPassword)
    ) {
      throw new BadRequestException(
        'Password must include uppercase, lowercase, number and symbol.',
      );
    }

    const user = await this.prisma.user.findUnique({
      where: { email },
    });

    if (
      !user ||
      !user.isActive ||
      !['CUSTOMER', 'SUPER_ADMIN'].includes(
        user.role,
      )
    ) {
      throw new UnauthorizedException(
        'Invalid or expired password reset code.',
      );
    }

    // Verify the password reset OTP.
    // This also clears the OTP after successful verification.

    await this.verifyEmailOtp(
      user,
      dto.code,
      'PASSWORD_RESET',
    );

    // Prevent reusing the existing password.

    const samePassword = await bcrypt.compare(
      dto.newPassword,
      user.passwordHash,
    );

    if (samePassword) {
      throw new BadRequestException(
        'New password must be different from your current password.',
      );
    }

    const newPasswordHash = await bcrypt.hash(
      dto.newPassword,
      12,
    );

    await this.prisma.user.update({
      where: {
        id: user.id,
      },
      data: {
        passwordHash: newPasswordHash,
      },
    });

    return {
      message:
        'Password reset successfully. Please log in using your new password.',
    };
  }

  // ==================================================
  // SEND LOGIN EMAIL OTP
  // ==================================================

  async sendLoginOtp(challengeToken: string) {
    const user =
      await this.validateChallenge(challengeToken);

    if (
      user.role === 'SUPER_ADMIN' &&
      !user.emailOtpEnabled
    ) {
      throw new ForbiddenException(
        'Email verification is not enabled.',
      );
    }

    return this.createEmailOtp(user, 'LOGIN');
  }

  // ==================================================
  // VERIFY LOGIN MFA
  // ==================================================

  async verifyTwoFactorLogin(dto: any) {
    const user =
      await this.validateChallenge(
        dto.challengeToken,
      );

    if (dto.method === 'TOTP') {
      if (
        user.role !== 'SUPER_ADMIN' ||
        !user.totpEnabled ||
        !user.totpSecretEncrypted
      ) {
        throw new ForbiddenException(
          'Authenticator verification is not enabled.',
        );
      }

      const secret = this.crypto.decrypt(
        user.totpSecretEncrypted,
      );

      const valid = speakeasy.totp.verify({
        secret,
        encoding: 'base32',
        token: dto.code,
        window: 1,
      });

      if (!valid) {
        throw new UnauthorizedException(
          'Invalid authenticator code.',
        );
      }
    } else if (dto.method === 'EMAIL') {
      if (
        user.role === 'SUPER_ADMIN' &&
        !user.emailOtpEnabled
      ) {
        throw new ForbiddenException(
          'Email verification is not enabled.',
        );
      }

      await this.verifyEmailOtp(
        user,
        dto.code,
        'LOGIN',
      );
    } else {
      throw new BadRequestException(
        'Invalid verification method.',
      );
    }

    return this.issueAccessToken(user);
  }

  // ==================================================
  // GET TWO-FACTOR STATUS
  // ==================================================

  async getTwoFactorStatus(userId: string) {
    const admin = await this.getAdmin(userId);

    return {
      enabled: admin.twoFactorEnabled,
      authenticatorEnabled: admin.totpEnabled,
      emailEnabled: admin.emailOtpEnabled,
      email: admin.email,
    };
  }

  // ==================================================
  // AUTHENTICATOR SETUP
  // ==================================================

  async setupTotp(
    userId: string,
    currentPassword: string,
  ) {
    const admin = await this.getAdmin(userId);

    await this.checkPassword(
      admin,
      currentPassword,
    );

    const generated = speakeasy.generateSecret({
      name: `NFC PLATFORM (${admin.email})`,
      issuer: 'NFC PLATFORM',
      length: 20,
    });

    if (
      !generated.base32 ||
      !generated.otpauth_url
    ) {
      throw new BadRequestException(
        'Unable to generate authenticator setup.',
      );
    }

    const encrypted = this.crypto.encrypt(
      generated.base32,
    );

    await this.prisma.user.update({
      where: { id: userId },
      data: {
        totpSecretEncrypted: encrypted,
        totpEnabled: false,
      },
    });

    const qrCode = await QRCode.toDataURL(
      generated.otpauth_url,
    );

    return {
      message:
        'Scan this QR code with your authenticator app.',
      qrCode,
      manualSecret: generated.base32,
    };
  }

  async enableTotp(
    userId: string,
    code: string,
  ) {
    const admin = await this.getAdmin(userId);

    if (!admin.totpSecretEncrypted) {
      throw new BadRequestException(
        'Please set up your authenticator first.',
      );
    }

    const secret = this.crypto.decrypt(
      admin.totpSecretEncrypted,
    );

    const valid = speakeasy.totp.verify({
      secret,
      encoding: 'base32',
      token: code,
      window: 1,
    });

    if (!valid) {
      throw new UnauthorizedException(
        'Authenticator code is incorrect.',
      );
    }

    await this.prisma.user.update({
      where: { id: userId },
      data: {
        totpEnabled: true,
        twoFactorEnabled: true,
      },
    });

    return {
      message:
        'Authenticator two-factor authentication enabled.',
    };
  }

  // ==================================================
  // EMAIL OTP SETUP
  // ==================================================

  async startEmailSetup(
    userId: string,
    currentPassword: string,
  ) {
    const admin = await this.getAdmin(userId);

    await this.checkPassword(
      admin,
      currentPassword,
    );

    return this.createEmailOtp(
      admin,
      'ENABLE_EMAIL',
    );
  }

  async verifyEmailSetup(
    userId: string,
    code: string,
  ) {
    const admin = await this.getAdmin(userId);

    await this.verifyEmailOtp(
      admin,
      code,
      'ENABLE_EMAIL',
    );

    await this.prisma.user.update({
      where: { id: userId },
      data: {
        emailOtpEnabled: true,
        twoFactorEnabled: true,
      },
    });

    return {
      message:
        'Email two-factor authentication enabled.',
    };
  }

  // ==================================================
  // DISABLE EMAIL OTP - REQUEST CODE
  // ==================================================

  async sendDisableEmailOtp(
    userId: string,
    currentPassword: string,
  ) {
    const admin = await this.getAdmin(userId);

    await this.checkPassword(
      admin,
      currentPassword,
    );

    if (!admin.emailOtpEnabled) {
      throw new BadRequestException(
        'Email verification is not enabled.',
      );
    }

    return this.createEmailOtp(
      admin,
      'DISABLE',
    );
  }

  // ==================================================
  // DISABLE ALL TWO-FACTOR AUTHENTICATION
  // ==================================================

  async disableTwoFactor(
    userId: string,
    dto: any,
  ) {
    const admin = await this.getAdmin(userId);

    await this.checkPassword(
      admin,
      dto.currentPassword,
    );

    if (dto.method === 'TOTP') {
      if (
        !admin.totpEnabled ||
        !admin.totpSecretEncrypted
      ) {
        throw new BadRequestException(
          'Authenticator is not enabled.',
        );
      }

      const secret = this.crypto.decrypt(
        admin.totpSecretEncrypted,
      );

      const valid = speakeasy.totp.verify({
        secret,
        encoding: 'base32',
        token: dto.code,
        window: 1,
      });

      if (!valid) {
        throw new UnauthorizedException(
          'Invalid authenticator code.',
        );
      }
    } else if (dto.method === 'EMAIL') {
      if (!admin.emailOtpEnabled) {
        throw new BadRequestException(
          'Email OTP is not enabled.',
        );
      }

      await this.verifyEmailOtp(
        admin,
        dto.code,
        'DISABLE',
      );
    } else {
      throw new BadRequestException(
        'Invalid verification method.',
      );
    }

    await this.prisma.user.update({
      where: { id: userId },
      data: {
        twoFactorEnabled: false,
        totpEnabled: false,
        totpSecretEncrypted: null,
        emailOtpEnabled: false,
        emailOtpHash: null,
        emailOtpExpiresAt: null,
        emailOtpPurpose: null,
        emailOtpAttempts: 0,
        emailOtpLastSentAt: null,
      },
    });

    return {
      message:
        'Two-factor authentication disabled.',
    };
  }

  // ==================================================
  // CHANGE SUPER ADMIN PASSWORD
  // ==================================================

  async changeSuperAdminPassword(
    userId: string,
    dto: ChangePasswordDto,
  ) {
    if (
      dto.newPassword !== dto.confirmNewPassword
    ) {
      throw new BadRequestException(
        'New passwords do not match',
      );
    }

    if (
      dto.currentPassword === dto.newPassword
    ) {
      throw new BadRequestException(
        'New password must be different from current password',
      );
    }

    const admin = await this.getAdmin(userId);

    await this.checkPassword(
      admin,
      dto.currentPassword,
    );

    const newPasswordHash = await bcrypt.hash(
      dto.newPassword,
      12,
    );

    await this.prisma.user.update({
      where: { id: userId },
      data: {
        passwordHash: newPasswordHash,
      },
    });

    return {
      message: 'Password changed successfully',
    };
  }
}

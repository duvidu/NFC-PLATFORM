
import {
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';

import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';

import { PrismaService } from '../../prisma/prisma.service.js';

export interface JwtPayload {
  sub: string;
  email?: string;
  role: 'SUPER_ADMIN' | 'CUSTOMER';
  tokenUse?: string;
  iat?: number;
  exp?: number;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    configService: ConfigService,
    private readonly prisma: PrismaService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),

      ignoreExpiration: false,

      secretOrKey: configService.getOrThrow<string>(
        'JWT_SECRET',
      ),
    });
  }

  async validate(payload: JwtPayload) {

    // ================================================
    // 1. VALIDATE TOKEN PAYLOAD
    // ================================================

    if (
      !payload ||
      !payload.sub ||
      !payload.role ||
      !['SUPER_ADMIN', 'CUSTOMER'].includes(
        payload.role,
      )
    ) {
      throw new UnauthorizedException(
        'Invalid authentication token.',
      );
    }

    // ================================================
    // 2. REJECT MFA CHALLENGE TOKENS
    // ================================================

    // Temporary MFA tokens must never authorize
    // protected API requests.

    if (payload.tokenUse === 'MFA_CHALLENGE') {
      throw new UnauthorizedException(
        'Complete two-factor authentication first.',
      );
    }

    // Only ACCESS tokens are accepted.
    // Tokens without tokenUse are also rejected.

    if (payload.tokenUse !== 'ACCESS') {
      throw new UnauthorizedException(
        'Invalid token type.',
      );
    }

    // ================================================
    // 3. FIND USER IN DATABASE
    // ================================================

    const user = await this.prisma.user.findUnique({
      where: {
        id: payload.sub,
      },

      select: {
        id: true,
        email: true,
        username: true,
        role: true,
        isActive: true,
      },
    });

    // ================================================
    // 4. CHECK ACCOUNT STATUS
    // ================================================

    if (!user) {
      throw new UnauthorizedException(
        'Account does not exist.',
      );
    }

    if (!user.isActive) {
      throw new UnauthorizedException(
        'Your account is inactive.',
      );
    }

    // ================================================
    // 5. VERIFY TOKEN ROLE
    // ================================================

    if (user.role !== payload.role) {
      throw new UnauthorizedException(
        'Account permissions have changed. Please log in again.',
      );
    }

    // ================================================
    // 6. RETURN AUTHENTICATED USER
    // ================================================

    return {
      id: user.id,
      email: user.email,
      username: user.username,
      role: user.role,
      isActive: user.isActive,
    };
  }
}

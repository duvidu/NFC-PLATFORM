
import {
  ConflictException,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';

import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';

import { PrismaService } from '../prisma/prisma.service.js';
import { AdminSetupDto } from './dto/admin-setup.dto.js';

@Injectable()
export class AdminSetupService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
  ) {}

  async createFirstAdmin(dto: AdminSetupDto, setupKey: string) {
    const expectedKey = this.configService.getOrThrow<string>(
      'ADMIN_SETUP_KEY',
    );

    if (!setupKey || setupKey !== expectedKey) {
      throw new ForbiddenException('Invalid setup key');
    }

    const existingAdmin = await this.prisma.user.findFirst({
      where: { role: 'SUPER_ADMIN' },
    });

    if (existingAdmin) {
      throw new ConflictException(
        'Super Admin has already been initialized',
      );
    }

    const email = dto.email.trim().toLowerCase();
    const username = dto.username.trim();

    const existingUser = await this.prisma.user.findFirst({
      where: {
        OR: [
          { email },
          { username },
        ],
      },
    });

    if (existingUser) {
      throw new ConflictException('Email or username already exists');
    }

    const passwordHash = await bcrypt.hash(dto.password, 12);

    const admin = await this.prisma.user.create({
      data: {
        email,
        username,
        passwordHash,
        role: 'SUPER_ADMIN',
      },
      select: {
        id: true,
        email: true,
        username: true,
        role: true,
        createdAt: true,
      },
    });

    return {
      message: 'Super Admin created successfully',
      admin,
    };
  }
}

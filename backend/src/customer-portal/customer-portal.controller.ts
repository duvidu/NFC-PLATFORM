
import {
  Controller,
  Get,
  Patch,
  Body,
  UseGuards,
  UseInterceptors,
  UploadedFiles,
  BadRequestException,
} from '@nestjs/common';

import { FileFieldsInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { mkdirSync } from 'fs';
import { join } from 'path';
import { randomUUID } from 'crypto';

import { CustomerPortalService } from './customer-portal.service.js';
import { UpdateMyProfileDto } from './dto/update-my-profile.dto.js';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';

const isVercel = process.env.VERCEL === '1';

const uploadDirectory = isVercel
  ? '/tmp/uploads'
  : join(process.cwd(), 'uploads');

mkdirSync(uploadDirectory, { recursive: true });

const imageExtensions: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

@Controller('customer-portal')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('CUSTOMER')
export class CustomerPortalController {
  constructor(
    private readonly customerPortalService: CustomerPortalService,
  ) {}

  // GET MY PROFILE
  @Get('me')
  getMyProfile(
    @CurrentUser() user: {
      id: string;
      role: string;
    },
  ) {
    return this.customerPortalService.getMyProfile(
      user.id,
    );
  }

  // UPDATE MY PROFILE
  @Patch('me')
  @UseInterceptors(
    FileFieldsInterceptor(
      [
        { name: 'coverImage', maxCount: 1 },
        { name: 'profileImage', maxCount: 1 },
      ],
      {
        storage: diskStorage({
          destination: (_req, _file, callback) => {
            callback(null, uploadDirectory);
          },

          filename: (_req, file, callback) => {
            const extension =
              imageExtensions[file.mimetype];

            callback(
              null,
              `${randomUUID()}${extension}`,
            );
          },
        }),

        limits: {
          fileSize: 5 * 1024 * 1024,
        },

        fileFilter: (_req, file, callback) => {
          if (!imageExtensions[file.mimetype]) {
            return callback(
              new BadRequestException(
                'Only JPG, PNG and WEBP images are allowed',
              ),
              false,
            );
          }

          callback(null, true);
        },
      },
    ),
  )
  updateMyProfile(
    @CurrentUser() user: {
      id: string;
      role: string;
    },

    @Body() dto: UpdateMyProfileDto,

    @UploadedFiles()
    files: {
      coverImage?: Express.Multer.File[];
      profileImage?: Express.Multer.File[];
    },
  ) {
    const coverImage = files?.coverImage?.[0];
    const profileImage = files?.profileImage?.[0];

    return this.customerPortalService.updateMyProfile(
      user.id,
      dto,
      {
        ...(coverImage && {
          coverImageUrl: `/uploads/${coverImage.filename}`,
        }),

        ...(profileImage && {
          photoUrl: `/uploads/${profileImage.filename}`,
        }),
      },
    );
  }
}

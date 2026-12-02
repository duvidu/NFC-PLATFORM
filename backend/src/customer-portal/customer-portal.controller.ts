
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
import { memoryStorage } from 'multer';

import { CustomerPortalService } from './customer-portal.service.js';
import { UpdateMyProfileDto } from './dto/update-my-profile.dto.js';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';

import { BlobStorageService } from '../common/blob-storage.js';

// ==========================================
// IMAGE CONFIGURATION
// ==========================================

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
    private readonly blobStorage: BlobStorageService,
  ) {}

  // ==========================================
  // GET MY PROFILE
  // ==========================================

  @Get('me')
  getMyProfile(
    @CurrentUser()
    user: {
      id: string;
      role: string;
    },
  ) {
    return this.customerPortalService.getMyProfile(
      user.id,
    );
  }

  // ==========================================
  // UPDATE MY PROFILE
  // UPLOAD IMAGES TO VERCEL BLOB
  // ==========================================

  @Patch('me')
  @UseInterceptors(
    FileFieldsInterceptor(
      [
        { name: 'coverImage', maxCount: 1 },
        { name: 'profileImage', maxCount: 1 },
      ],
      {
        storage: memoryStorage(),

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
  async updateMyProfile(
    @CurrentUser()
    user: {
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

    // Upload selected images to Vercel Blob

    const [coverImageUrl, photoUrl] = await Promise.all([
      coverImage
        ? this.blobStorage.uploadImage(
            coverImage,
            'covers',
          )
        : Promise.resolve(undefined),

      profileImage
        ? this.blobStorage.uploadImage(
            profileImage,
            'profiles',
          )
        : Promise.resolve(undefined),
    ]);

    // Save permanent URLs in PostgreSQL

    return this.customerPortalService.updateMyProfile(
      user.id,
      dto,
      {
        ...(coverImageUrl && {
          coverImageUrl,
        }),

        ...(photoUrl && {
          photoUrl,
        }),
      },
    );
  }
}

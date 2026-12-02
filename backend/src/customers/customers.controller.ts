
import {
  Controller,
  Post,
  Get,
  Delete,
  Patch,
  Body,
  Param,
  ParseUUIDPipe,
  ParseBoolPipe,
  UseGuards,
  UseInterceptors,
  UploadedFiles,
  BadRequestException,
} from '@nestjs/common';

import { FileFieldsInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';

import { CustomersService } from './customers.service.js';
import { CreateCustomerDto } from './dto/create-customer.dto.js';
import { UpdateCustomerDto } from './dto/update-customer.dto.js';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';

import { BlobStorageService } from '../common/blob-storage.js';

// ==========================================
// IMAGE CONFIGURATION
// ==========================================

const imageExtensions: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

// ==========================================
// IMAGE UPLOAD INTERCEPTOR
// MEMORY STORAGE FOR VERCEL BLOB
// ==========================================

const imageUploadInterceptor = () =>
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
  );

@Controller('customers')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('SUPER_ADMIN')
export class CustomersController {
  constructor(
    private readonly customersService: CustomersService,
    private readonly blobStorage: BlobStorageService,
  ) {}

  // ==========================================
  // DASHBOARD STATISTICS
  // IMPORTANT: STATIC ROUTES MUST COME FIRST
  // ==========================================

  @Get('stats')
  getDashboardStats() {
    return this.customersService.getDashboardStats();
  }

  // ==========================================
  // INDIVIDUAL PROFILE VIEW STATISTICS
  // ==========================================

  @Get('profile-views')
  getProfileViewStatistics() {
    return this.customersService.getProfileViewStatistics();
  }

  // ==========================================
  // CREATE CUSTOMER
  // UPLOAD IMAGES TO VERCEL BLOB
  // ==========================================

  @Post()
  @UseInterceptors(imageUploadInterceptor())
  async createCustomer(
    @Body() dto: CreateCustomerDto,

    @UploadedFiles()
    files: {
      coverImage?: Express.Multer.File[];
      profileImage?: Express.Multer.File[];
    },
  ) {
    const coverImage = files?.coverImage?.[0];
    const profileImage = files?.profileImage?.[0];

    if (!coverImage || !profileImage) {
      throw new BadRequestException(
        'Both cover image and profile image are required',
      );
    }

    // Upload both images to Vercel Blob

    const [coverImageUrl, photoUrl] = await Promise.all([
      this.blobStorage.uploadImage(
        coverImage,
        'covers',
      ),

      this.blobStorage.uploadImage(
        profileImage,
        'profiles',
      ),
    ]);

    // Create customer using permanent image URLs

    return this.customersService.createCustomer(
      dto,
      {
        coverImageUrl,
        photoUrl,
      },
    );
  }

  // ==========================================
  // GET ALL CUSTOMERS
  // ==========================================

  @Get()
  getAllCustomers() {
    return this.customersService.getAllCustomers();
  }

  // ==========================================
  // GET CUSTOMER DETAILS
  // ==========================================

  @Get(':id')
  getCustomerById(
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.customersService.getCustomerById(id);
  }

  // ==========================================
  // UPDATE CUSTOMER AND PROFILE
  // UPLOAD UPDATED IMAGES TO VERCEL BLOB
  // ==========================================

  @Patch(':id')
  @UseInterceptors(imageUploadInterceptor())
  async updateCustomer(
    @Param('id', ParseUUIDPipe) id: string,

    @Body() dto: UpdateCustomerDto,

    @UploadedFiles()
    files: {
      coverImage?: Express.Multer.File[];
      profileImage?: Express.Multer.File[];
    },
  ) {
    const coverImage = files?.coverImage?.[0];
    const profileImage = files?.profileImage?.[0];

    // Upload only the images selected for updating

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

    // Update customer using permanent image URLs

    return this.customersService.updateCustomer(
      id,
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

  // ==========================================
  // ACTIVATE / DEACTIVATE CUSTOMER
  // ==========================================

  @Patch(':id/status')
  updateCustomerStatus(
    @Param('id', ParseUUIDPipe) id: string,

    @Body('isActive', ParseBoolPipe)
    isActive: boolean,
  ) {
    return this.customersService.updateCustomerStatus(
      id,
      isActive,
    );
  }

  // ==========================================
  // DELETE CUSTOMER
  // ==========================================

  @Delete(':id')
  deleteCustomer(
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.customersService.deleteCustomer(id);
  }
}

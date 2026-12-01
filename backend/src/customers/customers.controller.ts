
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
import { diskStorage } from 'multer';
import { mkdirSync } from 'fs';
import { join } from 'path';
import { randomUUID } from 'crypto';

import { CustomersService } from './customers.service.js';
import { CreateCustomerDto } from './dto/create-customer.dto.js';
import { UpdateCustomerDto } from './dto/update-customer.dto.js';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';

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

const imageUploadInterceptor = () =>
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
          const extension = imageExtensions[file.mimetype];

          callback(null, `${randomUUID()}${extension}`);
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
  );

@Controller('customers')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('SUPER_ADMIN')
export class CustomersController {
  constructor(
    private readonly customersService: CustomersService,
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
  // ==========================================

  @Post()
  @UseInterceptors(imageUploadInterceptor())
  createCustomer(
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

    return this.customersService.createCustomer(dto, {
      coverImageUrl: `/uploads/${coverImage.filename}`,
      photoUrl: `/uploads/${profileImage.filename}`,
    });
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
  // ==========================================

  @Patch(':id')
  @UseInterceptors(imageUploadInterceptor())
  updateCustomer(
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

    return this.customersService.updateCustomer(
      id,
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

  // ==========================================
  // ACTIVATE / DEACTIVATE CUSTOMER
  // ==========================================

  @Patch(':id/status')
  updateCustomerStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body('isActive', ParseBoolPipe) isActive: boolean,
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

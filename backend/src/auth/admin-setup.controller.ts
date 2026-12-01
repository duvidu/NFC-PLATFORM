
import {
  Body,
  Controller,
  Headers,
  HttpCode,
  HttpStatus,
  Post,
  UsePipes,
  ValidationPipe,
} from '@nestjs/common';

import { AdminSetupService } from './admin-setup.service.js';
import { AdminSetupDto } from './dto/admin-setup.dto.js';

@Controller('auth/setup')
export class AdminSetupController {
  constructor(
    private readonly adminSetupService: AdminSetupService,
  ) {}

  @Post('first-admin')
  @HttpCode(HttpStatus.CREATED)
  @UsePipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  )
  async createFirstAdmin(
    @Body() dto: AdminSetupDto,
    @Headers('x-admin-setup-key') setupKey: string,
  ) {
    return this.adminSetupService.createFirstAdmin(dto, setupKey);
  }
}
//hi

import { Module } from '@nestjs/common';

import { CustomersController } from './customers.controller.js';
import { CustomersService } from './customers.service.js';
import { AuthModule } from '../auth/auth.module.js';
import { BlobStorageModule } from '../common/blob-storage.module.js';

@Module({
  imports: [
    AuthModule,
    BlobStorageModule,
  ],

  controllers: [
    CustomersController,
  ],

  providers: [
    CustomersService,
  ],

  exports: [
    CustomersService,
  ],
})
export class CustomersModule {}

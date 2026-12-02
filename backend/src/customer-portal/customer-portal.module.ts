
import { Module } from '@nestjs/common';

import { CustomerPortalController } from './customer-portal.controller.js';
import { CustomerPortalService } from './customer-portal.service.js';
import { BlobStorageModule } from '../common/blob-storage.module.js';
import { AuthModule } from '../auth/auth.module.js';

@Module({
  imports: [
    AuthModule,
    BlobStorageModule,
  ],

  controllers: [
    CustomerPortalController,
  ],

  providers: [
    CustomerPortalService,
  ],

  exports: [
    CustomerPortalService,
  ],
})
export class CustomerPortalModule {}

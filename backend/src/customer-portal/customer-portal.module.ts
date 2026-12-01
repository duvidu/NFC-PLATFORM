
import { Module } from '@nestjs/common';

import { CustomerPortalController } from './customer-portal.controller.js';
import { CustomerPortalService } from './customer-portal.service.js';

import { AuthModule } from '../auth/auth.module.js';

@Module({
  imports: [AuthModule],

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


import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';

import { PrismaModule } from './prisma/prisma.module.js';
import { AuthModule } from './auth/auth.module.js';
import { CustomersModule } from './customers/customers.module.js';
import { CustomerPortalModule } from './customer-portal/customer-portal.module.js';
import { PublicProfilesModule } from './public-profiles/public-profiles.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    PrismaModule,
    AuthModule,
    CustomersModule,
    CustomerPortalModule,
    PublicProfilesModule,
  ],
})
export class AppModule {}

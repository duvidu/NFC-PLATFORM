
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';

import { PrismaModule } from './prisma/prisma.module';
import { AuthModule } from './auth/auth.module';
import { CustomersModule } from './customers/customers.module';
import { CustomerPortalModule } from './customer-portal/customer-portal.module';
import { PublicProfilesModule } from './public-profiles/public-profiles.module';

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

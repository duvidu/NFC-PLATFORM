import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';

import { PublicProfilesController } from './public-profiles.controller';
import { PublicProfilesService } from './public-profiles.service';

@Module({
  imports: [PrismaModule],
  controllers: [PublicProfilesController],
  providers: [PublicProfilesService],
  exports: [PublicProfilesService],
})
export class PublicProfilesModule {}
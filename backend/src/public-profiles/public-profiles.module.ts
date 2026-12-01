import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module.js';

import { PublicProfilesController } from './public-profiles.controller.js';
import { PublicProfilesService } from './public-profiles.service.js';

@Module({
  imports: [PrismaModule],
  controllers: [PublicProfilesController],
  providers: [PublicProfilesService],
  exports: [PublicProfilesService],
})
export class PublicProfilesModule {}
import { Controller, Get, Param } from '@nestjs/common';
import { PublicProfilesService } from './public-profiles.service.js';

@Controller('public-profiles')
export class PublicProfilesController {
  constructor(
    private readonly publicProfilesService: PublicProfilesService,
  ) {}

  @Get(':slug')
  getProfile(@Param('slug') slug: string) {
    return this.publicProfilesService.getProfileBySlug(slug);
  }
}
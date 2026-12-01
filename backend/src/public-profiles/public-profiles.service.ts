import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class PublicProfilesService {
  constructor(private readonly prisma: PrismaService) {}

  async getProfileBySlug(slug: string) {
    const profile = await this.prisma.profile.findUnique({
      where: { slug },
      select: {
        id: true,
        slug: true,
        fullName: true,
        jobTitle: true,
        companyName: true,
        description: true,
        phoneNumber: true,
        whatsappNumber: true,
        email: true,
        website: true,
        photoUrl: true,
        coverImageUrl: true,
        isPublished: true,
        isVerified: true,
        socialLinks: {
          orderBy: { sortOrder: 'asc' },
          select: {
            platform: true,
            url: true,
          },
        },
      },
    });

    // Only published profiles are publicly accessible.
    if (!profile || !profile.isPublished) {
      throw new NotFoundException(
        'Profile not found or not published',
      );
    }

    return profile;
  }
}
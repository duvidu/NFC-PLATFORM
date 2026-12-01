
import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';

import { PrismaService } from '../prisma/prisma.service.js';
import { UpdateMyProfileDto } from './dto/update-my-profile.dto.js';

interface MyProfileImages {
  coverImageUrl?: string;
  photoUrl?: string;
}

interface SocialLinkInput {
  platform: string;
  url: string;
}

@Injectable()
export class CustomerPortalService {
  constructor(
    private readonly prisma: PrismaService,
  ) {}

  // GET ONLY THE LOGGED-IN CUSTOMER'S PROFILE
  async getMyProfile(userId: string) {
    const customer = await this.prisma.user.findFirst({
      where: {
        id: userId,
        role: 'CUSTOMER',
        isActive: true,
      },

      select: {
        id: true,
        email: true,
        username: true,
        role: true,
        createdAt: true,

        profile: {
          include: {
            socialLinks: {
              orderBy: {
                sortOrder: 'asc',
              },
            },

            nfcCards: {
              select: {
                id: true,
                cardNumber: true,
                status: true,
                assignedAt: true,
              },
            },
          },
        },
      },
    });

    if (!customer) {
      throw new NotFoundException(
        'Customer account not found',
      );
    }

    if (!customer.profile) {
      throw new NotFoundException(
        'Your digital profile has not been created',
      );
    }

    return customer;
  }

  // VALIDATE SOCIAL LINKS
  private parseSocialLinks(
    value?: string,
  ): SocialLinkInput[] | undefined {
    if (value === undefined) {
      return undefined;
    }

    let links: unknown;

    try {
      links = JSON.parse(value);
    } catch {
      throw new BadRequestException(
        'Invalid social links format',
      );
    }

    if (!Array.isArray(links)) {
      throw new BadRequestException(
        'Social links must be an array',
      );
    }

    const allowedPlatforms = [
      'facebook',
      'instagram',
      'linkedin',
      'youtube',
      'tiktok',
      'x',
      'twitter',
    ];

    const result: SocialLinkInput[] = links.map(
      (link: any) => {
        if (
          !link ||
          typeof link.platform !== 'string' ||
          typeof link.url !== 'string'
        ) {
          throw new BadRequestException(
            'Invalid social media link',
          );
        }

        const platform = link.platform
          .trim()
          .toLowerCase();

        const url = link.url.trim();

        if (!allowedPlatforms.includes(platform)) {
          throw new BadRequestException(
            `Unsupported platform: ${platform}`,
          );
        }

        let parsedUrl: URL;

        try {
          parsedUrl = new URL(url);
        } catch {
          throw new BadRequestException(
            `Invalid URL for ${platform}`,
          );
        }

        if (
          parsedUrl.protocol !== 'http:' &&
          parsedUrl.protocol !== 'https:'
        ) {
          throw new BadRequestException(
            `Invalid URL for ${platform}`,
          );
        }

        return {
          platform,
          url,
        };
      },
    );

    const platforms = result.map(
      (link) => link.platform,
    );

    if (new Set(platforms).size !== platforms.length) {
      throw new BadRequestException(
        'Each social media platform can only appear once',
      );
    }

    return result;
  }

  // UPDATE ONLY THE LOGGED-IN CUSTOMER'S PROFILE
  async updateMyProfile(
    userId: string,
    dto: UpdateMyProfileDto,
    images: MyProfileImages = {},
  ) {
    const customer = await this.prisma.user.findFirst({
      where: {
        id: userId,
        role: 'CUSTOMER',
        isActive: true,
      },

      select: {
        id: true,
        profile: {
          select: {
            id: true,
          },
        },
      },
    });

    if (!customer || !customer.profile) {
      throw new NotFoundException(
        'Customer profile not found',
      );
    }

    const socialLinks = this.parseSocialLinks(
      dto.socialLinks,
    );

    return this.prisma.$transaction(async (tx) => {
      await tx.profile.update({
        where: {
          userId: customer.id,
        },

        data: {
          ...(dto.fullName !== undefined && {
            fullName: dto.fullName.trim(),
          }),

          ...(dto.jobTitle !== undefined && {
            jobTitle: dto.jobTitle.trim() || null,
          }),

          ...(dto.companyName !== undefined && {
            companyName:
              dto.companyName.trim() || null,
          }),

          ...(dto.description !== undefined && {
            description:
              dto.description.trim() || null,
          }),

          ...(dto.phoneNumber !== undefined && {
            phoneNumber:
              dto.phoneNumber.trim() || null,
          }),

          ...(dto.whatsappNumber !== undefined && {
            whatsappNumber:
              dto.whatsappNumber.trim() || null,
          }),

          ...(dto.profileEmail !== undefined && {
            email:
              dto.profileEmail.trim().toLowerCase() ||
              null,
          }),

          ...(dto.website !== undefined && {
            website: dto.website.trim() || null,
          }),

          ...(images.coverImageUrl && {
            coverImageUrl: images.coverImageUrl,
          }),

          ...(images.photoUrl && {
            photoUrl: images.photoUrl,
          }),
        },
      });

      // Replace social links when the customer submits them
      if (socialLinks !== undefined) {
        await tx.socialLink.deleteMany({
          where: {
            profileId: customer.profile!.id,
          },
        });

        if (socialLinks.length > 0) {
          await tx.socialLink.createMany({
            data: socialLinks.map((link, index) => ({
              profileId: customer.profile!.id,
              platform: link.platform,
              url: link.url,
              sortOrder: index,
            })),
          });
        }
      }

      return tx.user.findUnique({
        where: {
          id: customer.id,
        },

        select: {
          id: true,
          email: true,
          username: true,

          profile: {
            include: {
              socialLinks: {
                orderBy: {
                  sortOrder: 'asc',
                },
              },
            },
          },
        },
      });
    });
  }
}

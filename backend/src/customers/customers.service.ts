
import {
  Injectable,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';

import { PrismaService } from '../prisma/prisma.service.js';
import { CreateCustomerDto } from './dto/create-customer.dto.js';
import { UpdateCustomerDto } from './dto/update-customer.dto.js';

import * as bcrypt from 'bcrypt';
import { randomBytes } from 'crypto';

interface CustomerImages {
  coverImageUrl: string;
  photoUrl: string;
}

interface UpdateImages {
  coverImageUrl?: string;
  photoUrl?: string;
}

interface SocialLinkInput {
  platform: string;
  url: string;
}

@Injectable()
export class CustomersService {
  constructor(private readonly prisma: PrismaService) {}

  // Generate unique profile slug
  private async generateUniqueSlug(
    fullName: string,
  ): Promise<string> {
    const baseSlug =
      fullName
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || 'customer';

    let slug = baseSlug;

    while (
      await this.prisma.profile.findUnique({
        where: { slug },
        select: { id: true },
      })
    ) {
      slug = `${baseSlug}-${randomBytes(3).toString('hex')}`;
    }

    return slug;
  }

  // Parse social links
  private parseSocialLinks(
    value?: string,
  ): SocialLinkInput[] {
    if (!value) return [];

    let links: unknown;

    try {
      links = JSON.parse(value);
    } catch {
      throw new ConflictException(
        'Invalid social media links format',
      );
    }

    if (!Array.isArray(links)) {
      throw new ConflictException(
        'Social media links must be an array',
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

    const normalized = links.map((link: any) => {
      if (
        !link ||
        typeof link.platform !== 'string' ||
        typeof link.url !== 'string'
      ) {
        throw new ConflictException(
          'Invalid social media link',
        );
      }

      const platform = link.platform.toLowerCase().trim();
      const url = link.url.trim();

      if (!allowedPlatforms.includes(platform)) {
        throw new ConflictException(
          `Unsupported social media platform: ${platform}`,
        );
      }

      let parsedUrl: URL;

      try {
        parsedUrl = new URL(url);
      } catch {
        throw new ConflictException(
          `Invalid URL for ${platform}`,
        );
      }

      if (
        parsedUrl.protocol !== 'http:' &&
        parsedUrl.protocol !== 'https:'
      ) {
        throw new ConflictException(
          `Invalid URL protocol for ${platform}`,
        );
      }

      return { platform, url };
    });

    const platforms = normalized.map(
      (link) => link.platform,
    );

    if (new Set(platforms).size !== platforms.length) {
      throw new ConflictException(
        'Duplicate social media platforms are not allowed',
      );
    }

    return normalized;
  }

  // CREATE CUSTOMER
  async createCustomer(
    dto: CreateCustomerDto,
    images: CustomerImages,
  ) {
    const email = dto.email.trim().toLowerCase();
    const username = dto.username?.trim() || null;

    const existingEmail = await this.prisma.user.findUnique({
      where: { email },
    });

    if (existingEmail) {
      throw new ConflictException(
        'Email is already registered',
      );
    }

    if (username) {
      const existingUsername =
        await this.prisma.user.findUnique({
          where: { username },
        });

      if (existingUsername) {
        throw new ConflictException(
          'Username is already taken',
        );
      }
    }

    const passwordHash = await bcrypt.hash(
      dto.password,
      12,
    );

    const slug = await this.generateUniqueSlug(
      dto.fullName,
    );

    const socialLinks = this.parseSocialLinks(
      dto.socialLinks,
    );

    const customer = await this.prisma.user.create({
      data: {
        email,
        username,
        passwordHash,
        role: 'CUSTOMER',
        isActive: true,

        profile: {
          create: {
            slug,
            fullName: dto.fullName.trim(),
            jobTitle: dto.jobTitle?.trim() || null,
            companyName: dto.companyName?.trim() || null,
            description: dto.description?.trim() || null,

            phoneNumber: dto.phoneNumber?.trim() || null,
            whatsappNumber:
              dto.whatsappNumber?.trim() || null,

            email:
              dto.profileEmail?.trim().toLowerCase() ||
              email,

            website: dto.website?.trim() || null,

            photoUrl: images.photoUrl,
            coverImageUrl: images.coverImageUrl,

            isPublished: false,
            isVerified: false,

            socialLinks: {
              create: socialLinks.map((link, index) => ({
                platform: link.platform,
                url: link.url,
                sortOrder: index,
              })),
            },
          },
        },
      },

      include: {
        profile: {
          include: {
            socialLinks: true,
          },
        },
      },
    });

    return {
      message: 'Customer created successfully',
      customer,
      profileUrl: `/p/${customer.profile?.slug}`,
    };
  }

  // GET ALL CUSTOMERS
  async getAllCustomers() {
    return this.prisma.user.findMany({
      where: {
        role: 'CUSTOMER',
      },

      select: {
        id: true,
        email: true,
        username: true,
        isActive: true,
        createdAt: true,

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

      orderBy: {
        createdAt: 'desc',
      },
    });
  }

  // GET CUSTOMER BY ID
  async getCustomerById(id: string) {
    const customer = await this.prisma.user.findFirst({
      where: {
        id,
        role: 'CUSTOMER',
      },

      select: {
        id: true,
        email: true,
        username: true,
        isActive: true,
        createdAt: true,

        profile: {
          include: {
            socialLinks: {
              orderBy: {
                sortOrder: 'asc',
              },
            },
            nfcCards: true,
          },
        },
      },
    });

    if (!customer) {
      throw new NotFoundException(
        'Customer not found',
      );
    }

    return customer;
  }

  // UPDATE CUSTOMER
  async updateCustomer(
    id: string,
    dto: UpdateCustomerDto,
    images: UpdateImages = {},
  ) {
    const existingCustomer =
      await this.prisma.user.findFirst({
        where: {
          id,
          role: 'CUSTOMER',
        },
        include: {
          profile: true,
        },
      });

    if (!existingCustomer) {
      throw new NotFoundException(
        'Customer not found',
      );
    }

    if (!existingCustomer.profile) {
      throw new NotFoundException(
        'Customer profile not found',
      );
    }

    const email =
      dto.email !== undefined
        ? dto.email.trim().toLowerCase()
        : undefined;

    const username =
      dto.username !== undefined
        ? dto.username.trim() || null
        : undefined;

    // Check duplicate login email
    if (
      email &&
      email !== existingCustomer.email
    ) {
      const duplicateEmail =
        await this.prisma.user.findUnique({
          where: { email },
        });

      if (duplicateEmail) {
        throw new ConflictException(
          'Email is already registered',
        );
      }
    }

    // Check duplicate username
    if (
      username !== undefined &&
      username !== existingCustomer.username &&
      username !== null
    ) {
      const duplicateUsername =
        await this.prisma.user.findUnique({
          where: { username },
        });

      if (duplicateUsername) {
        throw new ConflictException(
          'Username is already taken',
        );
      }
    }

    // Parse social links only when supplied
    const socialLinks =
      dto.socialLinks !== undefined
        ? this.parseSocialLinks(dto.socialLinks)
        : undefined;

    const updatedCustomer =
      await this.prisma.$transaction(async (tx) => {
        // Update account
        await tx.user.update({
          where: { id },
          data: {
            ...(email !== undefined ? { email } : {}),
            ...(username !== undefined ? { username } : {}),
          },
        });

        // Update profile
        await tx.profile.update({
          where: { userId: id },

          data: {
            ...(dto.fullName !== undefined
              ? { fullName: dto.fullName.trim() }
              : {}),

            ...(dto.jobTitle !== undefined
              ? { jobTitle: dto.jobTitle.trim() || null }
              : {}),

            ...(dto.companyName !== undefined
              ? {
                  companyName:
                    dto.companyName.trim() || null,
                }
              : {}),

            ...(dto.description !== undefined
              ? {
                  description:
                    dto.description.trim() || null,
                }
              : {}),

            ...(dto.phoneNumber !== undefined
              ? {
                  phoneNumber:
                    dto.phoneNumber.trim() || null,
                }
              : {}),

            ...(dto.whatsappNumber !== undefined
              ? {
                  whatsappNumber:
                    dto.whatsappNumber.trim() || null,
                }
              : {}),

            ...(dto.profileEmail !== undefined
              ? {
                  email:
                    dto.profileEmail.trim().toLowerCase() ||
                    null,
                }
              : {}),

            ...(dto.website !== undefined
              ? {
                  website: dto.website.trim() || null,
                }
              : {}),

            // Replace images only when new files are uploaded
            ...(images.photoUrl
              ? { photoUrl: images.photoUrl }
              : {}),

            ...(images.coverImageUrl
              ? { coverImageUrl: images.coverImageUrl }
              : {}),

            // Publishing settings
            ...(dto.isPublished !== undefined
              ? {
                  isPublished:
                    dto.isPublished === 'true',
                }
              : {}),

            ...(dto.isVerified !== undefined
              ? {
                  isVerified:
                    dto.isVerified === 'true',
                }
              : {}),
          },
        });

        // Update social media links
        if (socialLinks !== undefined) {
          await tx.socialLink.deleteMany({
            where: {
              profileId: existingCustomer.profile!.id,
            },
          });

          if (socialLinks.length > 0) {
            await tx.socialLink.createMany({
              data: socialLinks.map((link, index) => ({
                profileId: existingCustomer.profile!.id,
                platform: link.platform,
                url: link.url,
                sortOrder: index,
              })),
            });
          }
        }

        return tx.user.findUnique({
          where: { id },

          select: {
            id: true,
            email: true,
            username: true,
            role: true,
            isActive: true,
            createdAt: true,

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

    return {
      message: 'Customer updated successfully',
      customer: updatedCustomer,
    };
  }

  // DELETE CUSTOMER
  async deleteCustomer(id: string) {
    const customer = await this.prisma.user.findFirst({
      where: {
        id,
        role: 'CUSTOMER',
      },
    });

    if (!customer) {
      throw new NotFoundException(
        'Customer not found',
      );
    }

    await this.prisma.user.delete({
      where: { id },
    });

    return {
      message: 'Customer deleted successfully',
    };
  }

  // ACTIVATE / DEACTIVATE
  async updateCustomerStatus(
    id: string,
    isActive: boolean,
  ) {
    const customer = await this.prisma.user.findFirst({
      where: {
        id,
        role: 'CUSTOMER',
      },
    });

    if (!customer) {
      throw new NotFoundException(
        'Customer not found',
      );
    }

    return this.prisma.user.update({
      where: { id },
      data: { isActive },

      select: {
        id: true,
        email: true,
        username: true,
        isActive: true,
      },
    });
  }


  // ==========================================
  // ADMIN DASHBOARD STATISTICS
  // ==========================================

  async getDashboardStats() {
    const [
      totalCustomers,
      activeCustomers,
      profileViews,
    ] = await Promise.all([
      this.prisma.user.count({
        where: { role: 'CUSTOMER' },
      }),

      this.prisma.user.count({
        where: {
          role: 'CUSTOMER',
          isActive: true,
        },
      }),

      this.prisma.profileView.count(),
    ]);

    return {
      totalCustomers,
      activeCustomers,
      inactiveCustomers: totalCustomers - activeCustomers,
      profileViews,
    };
  }

  // ==========================================
  // INDIVIDUAL PROFILE VIEW STATISTICS
  // ==========================================

  async getProfileViewStatistics() {
    const profiles = await this.prisma.profile.findMany({
      where: {
        user: {
          role: 'CUSTOMER',
        },
      },
      select: {
        id: true,
        slug: true,
        fullName: true,
        photoUrl: true,
        isPublished: true,

        user: {
          select: {
            email: true,
            isActive: true,
          },
        },

        _count: {
          select: {
            views: true,
          },
        },
      },
      orderBy: {
        fullName: 'asc',
      },
    });

    const result = profiles.map((profile) => ({
      id: profile.id,
      slug: profile.slug,
      fullName: profile.fullName,
      photoUrl: profile.photoUrl,
      email: profile.user.email,
      isActive: profile.user.isActive,
      isPublished: profile.isPublished,
      totalViews: profile._count.views,
    }));

    return {
      totalViews: result.reduce(
        (sum, profile) => sum + profile.totalViews,
        0,
      ),
      totalProfiles: result.length,
      profiles: result,
    };
  }

}

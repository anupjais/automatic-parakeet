import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { PrismaService } from '../database/prisma.service.js';
import { ReviewStatus } from '../generated/prisma/enums.js';

import { AdminReviewQueryDto } from './dto/admin-review-query.dto.js';
import { UpdateReviewStatusDto } from './dto/update-review-status.dto.js';

@Injectable()
export class ReviewsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAllForAdmin(query: AdminReviewQueryDto) {
    const {
      page,
      limit,
      search,
      status,
      sortBy = 'createdAt',
      sortOrder = 'desc',
    } = query;

    const where = {
      ...(status && { status }),
      ...(search && {
        OR: [
          {
            title: {
              contains: search,
              mode: 'insensitive' as const,
            },
          },
          {
            comment: {
              contains: search,
              mode: 'insensitive' as const,
            },
          },
          {
            user: {
              name: {
                contains: search,
                mode: 'insensitive' as const,
              },
            },
          },
          {
            user: {
              email: {
                contains: search,
                mode: 'insensitive' as const,
              },
            },
          },
          {
            product: {
              name: {
                contains: search,
                mode: 'insensitive' as const,
              },
            },
          },
        ],
      }),
    };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.review.findMany({
        where,
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
          product: {
            select: {
              id: true,
              name: true,
              slug: true,
            },
          },
        },
        orderBy: {
          [sortBy]: sortOrder,
        },
        skip: (page - 1) * limit,
        take: limit,
      }),

      this.prisma.review.count({ where }),
    ]);

    return {
      items,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async findOneForAdmin(id: string) {
    const review = await this.prisma.review.findUnique({
      where: { id },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
        product: {
          select: {
            id: true,
            name: true,
            slug: true,
          },
        },
      },
    });

    if (!review) {
      throw new NotFoundException('Review not found');
    }

    return review;
  }

  async updateStatus(id: string, dto: UpdateReviewStatusDto) {
    const review = await this.prisma.review.findUnique({
      where: { id },
      select: {
        id: true,
        status: true,
      },
    });

    if (!review) {
      throw new NotFoundException('Review not found');
    }

    if (review.status === dto.status) {
      throw new BadRequestException(
        `Review is already ${dto.status.toLowerCase()}`,
      );
    }

    return this.prisma.review.update({
      where: { id },
      data: {
        status: dto.status,
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
        product: {
          select: {
            id: true,
            name: true,
            slug: true,
          },
        },
      },
    });
  }
}

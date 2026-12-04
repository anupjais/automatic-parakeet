import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { Prisma } from '../generated/prisma/client.js';
import { CouponType } from '../generated/prisma/enums.js';

import { PrismaService } from '../database/prisma.service.js';

import { CreateCouponDto } from './dto/create-coupon.dto.js';
import { GetCouponsQueryDto } from './dto/get-coupons-query.dto.js';
import { UpdateCouponDto } from './dto/update-coupon.dto.js';
import { UpdateCouponStatusDto } from './dto/update-coupon-status.dto.js';

@Injectable()
export class CouponsService {
  constructor(private readonly prisma: PrismaService) {}

  async createCoupon(dto: CreateCouponDto) {
    const code = dto.code.trim().toUpperCase();

    if (dto.type === CouponType.PERCENTAGE && dto.value > 100) {
      throw new BadRequestException('Percentage discount cannot exceed 100');
    }

    if (dto.type === CouponType.FIXED && dto.maximumDiscount !== undefined) {
      throw new BadRequestException(
        'Maximum discount is only applicable to percentage coupons',
      );
    }

    const startsAt = dto.startsAt ? new Date(dto.startsAt) : undefined;

    const expiresAt = dto.expiresAt ? new Date(dto.expiresAt) : undefined;

    if (startsAt && expiresAt && expiresAt <= startsAt) {
      throw new BadRequestException(
        'Expiration date must be later than the start date',
      );
    }

    const existingCoupon = await this.prisma.coupon.findUnique({
      where: { code },
      select: { id: true },
    });

    if (existingCoupon) {
      throw new ConflictException('Coupon code already exists');
    }

    try {
      return await this.prisma.coupon.create({
        data: {
          code,
          type: dto.type,
          value: dto.value,
          minimumOrderAmount: dto.minimumOrderAmount,
          maximumDiscount: dto.maximumDiscount,
          usageLimit: dto.usageLimit,
          startsAt,
          expiresAt,
        },
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException('Coupon code already exists');
      }

      throw error;
    }
  }

  async getCoupons(query: GetCouponsQueryDto) {
    const { page, limit, search, type, isActive } = query;

    const skip = (page - 1) * limit;

    const where: Prisma.CouponWhereInput = {
      ...(search && {
        code: {
          contains: search.trim(),
          mode: 'insensitive',
        },
      }),
      ...(type && { type }),
      ...(isActive !== undefined && { isActive }),
    };

    const [coupons, total] = await this.prisma.$transaction([
      this.prisma.coupon.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.coupon.count({ where }),
    ]);

    return {
      data: coupons,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async updateCoupon(id: string, dto: UpdateCouponDto) {
    const existingCoupon = await this.prisma.coupon.findUnique({
      where: { id },
    });

    if (!existingCoupon) {
      throw new NotFoundException('Coupon not found');
    }

    const type = dto.type ?? existingCoupon.type;
    const value = dto.value ?? Number(existingCoupon.value);

    if (value <= 0) {
      throw new BadRequestException('Coupon value must be greater than zero');
    }

    if (type === CouponType.PERCENTAGE && value > 100) {
      throw new BadRequestException('Percentage discount cannot exceed 100');
    }

    const maximumDiscount =
      dto.maximumDiscount !== undefined
        ? dto.maximumDiscount
        : existingCoupon.maximumDiscount
          ? Number(existingCoupon.maximumDiscount)
          : undefined;

    if (type === CouponType.FIXED && maximumDiscount !== undefined) {
      throw new BadRequestException(
        'Maximum discount is only applicable to percentage coupons',
      );
    }

    const startsAt =
      dto.startsAt !== undefined
        ? new Date(dto.startsAt)
        : existingCoupon.startsAt;

    const expiresAt =
      dto.expiresAt !== undefined
        ? new Date(dto.expiresAt)
        : existingCoupon.expiresAt;

    if (startsAt && expiresAt && expiresAt <= startsAt) {
      throw new BadRequestException(
        'Expiration date must be later than the start date',
      );
    }

    return this.prisma.coupon.update({
      where: { id },
      data: {
        type: dto.type,
        value: dto.value,
        minimumOrderAmount: dto.minimumOrderAmount,
        maximumDiscount: dto.maximumDiscount,
        usageLimit: dto.usageLimit,
        startsAt: dto.startsAt !== undefined ? startsAt : undefined,
        expiresAt: dto.expiresAt !== undefined ? expiresAt : undefined,
      },
    });
  }

  async updateCouponStatus(id: string, dto: UpdateCouponStatusDto) {
    const existingCoupon = await this.prisma.coupon.findUnique({
      where: { id },
      select: { id: true },
    });

    if (!existingCoupon) {
      throw new NotFoundException('Coupon not found');
    }

    return this.prisma.coupon.update({
      where: { id },
      data: { isActive: dto.isActive },
    });
  }
}

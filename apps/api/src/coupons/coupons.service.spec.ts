import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';

import { CouponType } from '../generated/prisma/enums.js';
import { PrismaService } from '../database/prisma.service.js';

import { CouponsService } from './coupons.service.js';

describe('CouponsService', () => {
  let service: CouponsService;

  const couponId = 'coupon-uuid-123';

  const coupon = {
    id: couponId,
    code: 'SAVE20',
    type: CouponType.PERCENTAGE,
    value: 20,
    minimumOrderAmount: 500,
    maximumDiscount: 200,
    usageLimit: 100,
    usageCount: 0,
    startsAt: null,
    expiresAt: null,
    isActive: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const prismaMock = {
    $transaction: vi.fn((queries) => Promise.all(queries)),
    coupon: {
      findUnique: vi.fn(),
      create: vi.fn(),
      findMany: vi.fn(),
      count: vi.fn(),
      update: vi.fn(),
    },
  };

  beforeEach(() => {
    vi.clearAllMocks();

    service = new CouponsService(prismaMock as unknown as PrismaService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  // Create coupon

  describe('createCoupon', () => {
    const createDto = {
      code: ' save20 ',
      type: CouponType.PERCENTAGE,
      value: 20,
      minimumOrderAmount: 500,
      maximumDiscount: 200,
      usageLimit: 100,
    };

    it('should create a coupon with normalized code', async () => {
      prismaMock.coupon.findUnique.mockResolvedValue(null);
      prismaMock.coupon.create.mockResolvedValue(coupon);

      const result = await service.createCoupon(createDto);

      expect(result).toEqual(coupon);

      expect(prismaMock.coupon.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          code: 'SAVE20',
          type: CouponType.PERCENTAGE,
          value: 20,
        }),
      });
    });

    it('should reject percentage discounts above 100', async () => {
      await expect(
        service.createCoupon({
          ...createDto,
          value: 101,
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should reject maximum discount for fixed coupons', async () => {
      await expect(
        service.createCoupon({
          ...createDto,
          type: CouponType.FIXED,
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should reject expiration dates before start dates', async () => {
      await expect(
        service.createCoupon({
          ...createDto,
          startsAt: '2026-12-10T00:00:00.000Z',
          expiresAt: '2026-12-01T00:00:00.000Z',
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should reject duplicate coupon codes', async () => {
      prismaMock.coupon.findUnique.mockResolvedValue({ id: couponId });

      await expect(service.createCoupon(createDto)).rejects.toThrow(
        ConflictException,
      );

      expect(prismaMock.coupon.create).not.toHaveBeenCalled();
    });
  });

  // Get coupons

  describe('getCoupons', () => {
    it('should return paginated coupons', async () => {
      prismaMock.coupon.findMany.mockResolvedValue([coupon]);
      prismaMock.coupon.count.mockResolvedValue(1);

      const result = await service.getCoupons({
        page: 1,
        limit: 20,
      });

      expect(result.data).toEqual([coupon]);

      expect(result.pagination).toEqual({
        page: 1,
        limit: 20,
        total: 1,
        totalPages: 1,
      });
    });

    it('should apply search and filters', async () => {
      prismaMock.coupon.findMany.mockResolvedValue([coupon]);
      prismaMock.coupon.count.mockResolvedValue(1);

      await service.getCoupons({
        page: 1,
        limit: 10,
        search: 'SAVE',
        type: CouponType.PERCENTAGE,
        isActive: true,
      });

      expect(prismaMock.coupon.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            code: {
              contains: 'SAVE',
              mode: 'insensitive',
            },
            type: CouponType.PERCENTAGE,
            isActive: true,
          },
          skip: 0,
          take: 10,
        }),
      );
    });

    it('should return empty results when no coupons exist', async () => {
      prismaMock.coupon.findMany.mockResolvedValue([]);
      prismaMock.coupon.count.mockResolvedValue(0);

      const result = await service.getCoupons({
        page: 1,
        limit: 20,
      });

      expect(result.data).toHaveLength(0);
      expect(result.pagination.total).toBe(0);
      expect(result.pagination.totalPages).toBe(0);
    });
  });

  // Update coupon

  describe('updateCoupon', () => {
    it('should update coupon details', async () => {
      prismaMock.coupon.findUnique.mockResolvedValue(coupon);
      prismaMock.coupon.update.mockResolvedValue({
        ...coupon,
        value: 25,
      });

      const result = await service.updateCoupon(couponId, {
        value: 25,
      });

      expect(result.value).toBe(25);

      expect(prismaMock.coupon.update).toHaveBeenCalledWith({
        where: { id: couponId },
        data: expect.objectContaining({
          value: 25,
        }),
      });
    });

    it('should reject updates for nonexistent coupons', async () => {
      prismaMock.coupon.findUnique.mockResolvedValue(null);

      await expect(
        service.updateCoupon(couponId, { value: 25 }),
      ).rejects.toThrow(NotFoundException);
    });

    it('should reject percentage discounts above 100', async () => {
      prismaMock.coupon.findUnique.mockResolvedValue(coupon);

      await expect(
        service.updateCoupon(couponId, { value: 101 }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should reject zero or negative coupon values', async () => {
      prismaMock.coupon.findUnique.mockResolvedValue(coupon);

      await expect(
        service.updateCoupon(couponId, { value: 0 }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  // Update coupon status

  describe('updateCouponStatus', () => {
    it('should activate or deactivate a coupon', async () => {
      prismaMock.coupon.findUnique.mockResolvedValue({
        id: couponId,
      });

      prismaMock.coupon.update.mockResolvedValue({
        ...coupon,
        isActive: false,
      });

      const result = await service.updateCouponStatus(couponId, {
        isActive: false,
      });

      expect(result.isActive).toBe(false);

      expect(prismaMock.coupon.update).toHaveBeenCalledWith({
        where: { id: couponId },
        data: { isActive: false },
      });
    });

    it('should reject status updates for nonexistent coupons', async () => {
      prismaMock.coupon.findUnique.mockResolvedValue(null);

      await expect(
        service.updateCouponStatus(couponId, {
          isActive: false,
        }),
      ).rejects.toThrow(NotFoundException);
    });
  });
});

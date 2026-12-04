import { BadRequestException, NotFoundException } from '@nestjs/common';

import { ReviewStatus } from '../generated/prisma/enums.js';
import { PrismaService } from '../database/prisma.service.js';

import { ReviewsService } from './reviews.service.js';

describe('ReviewsService', () => {
  let service: ReviewsService;

  const reviewId = 'review-uuid-123';

  const review = {
    id: reviewId,
    userId: 'user-uuid-123',
    productId: 'product-uuid-123',
    rating: 5,
    title: 'Excellent product',
    comment: 'Very good quality.',
    status: ReviewStatus.PENDING,
    isVerifiedPurchase: true,
    createdAt: new Date(),
    updatedAt: new Date(),
    user: {
      id: 'user-uuid-123',
      name: 'John Doe',
      email: 'john@example.com',
    },
    product: {
      id: 'product-uuid-123',
      name: 'Premium Product',
      slug: 'premium-product',
    },
  };

  const prismaMock = {
    $transaction: vi.fn((queries) => Promise.all(queries)),
    review: {
      findMany: vi.fn(),
      findUnique: vi.fn(),
      count: vi.fn(),
      update: vi.fn(),
    },
  };

  beforeEach(() => {
    vi.clearAllMocks();

    service = new ReviewsService(prismaMock as unknown as PrismaService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  // Get reviews

  describe('findAllForAdmin', () => {
    it('should return paginated reviews', async () => {
      prismaMock.review.findMany.mockResolvedValue([review]);
      prismaMock.review.count.mockResolvedValue(1);

      const result = await service.findAllForAdmin({
        page: 1,
        limit: 20,
      });

      expect(result.items).toEqual([review]);

      expect(result.meta).toEqual({
        total: 1,
        page: 1,
        limit: 20,
        totalPages: 1,
      });
    });

    it('should apply status and search filters', async () => {
      prismaMock.review.findMany.mockResolvedValue([review]);
      prismaMock.review.count.mockResolvedValue(1);

      await service.findAllForAdmin({
        page: 1,
        limit: 10,
        status: ReviewStatus.PENDING,
        search: 'John',
      });

      expect(prismaMock.review.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            status: ReviewStatus.PENDING,
            OR: expect.any(Array),
          }),
          skip: 0,
          take: 10,
        }),
      );
    });

    it('should return empty results when no reviews exist', async () => {
      prismaMock.review.findMany.mockResolvedValue([]);
      prismaMock.review.count.mockResolvedValue(0);

      const result = await service.findAllForAdmin({
        page: 1,
        limit: 20,
      });

      expect(result.items).toHaveLength(0);
      expect(result.meta.total).toBe(0);
      expect(result.meta.totalPages).toBe(0);
    });
  });

  // Get review details

  describe('findOneForAdmin', () => {
    it('should return review details', async () => {
      prismaMock.review.findUnique.mockResolvedValue(review);

      const result = await service.findOneForAdmin(reviewId);

      expect(result).toEqual(review);

      expect(prismaMock.review.findUnique).toHaveBeenCalledWith({
        where: { id: reviewId },
        include: expect.any(Object),
      });
    });

    it('should reject nonexistent reviews', async () => {
      prismaMock.review.findUnique.mockResolvedValue(null);

      await expect(service.findOneForAdmin(reviewId)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  // Update review status

  describe('updateStatus', () => {
    it('should approve a pending review', async () => {
      prismaMock.review.findUnique.mockResolvedValue({
        id: reviewId,
        status: ReviewStatus.PENDING,
      });

      prismaMock.review.update.mockResolvedValue({
        ...review,
        status: ReviewStatus.APPROVED,
      });

      const result = await service.updateStatus(reviewId, {
        status: ReviewStatus.APPROVED,
      });

      expect(result.status).toBe(ReviewStatus.APPROVED);

      expect(prismaMock.review.update).toHaveBeenCalledWith({
        where: { id: reviewId },
        data: { status: ReviewStatus.APPROVED },
        include: expect.any(Object),
      });
    });

    it('should reject a pending review', async () => {
      prismaMock.review.findUnique.mockResolvedValue({
        id: reviewId,
        status: ReviewStatus.PENDING,
      });

      prismaMock.review.update.mockResolvedValue({
        ...review,
        status: ReviewStatus.REJECTED,
      });

      const result = await service.updateStatus(reviewId, {
        status: ReviewStatus.REJECTED,
      });

      expect(result.status).toBe(ReviewStatus.REJECTED);
    });

    it('should reject updates for nonexistent reviews', async () => {
      prismaMock.review.findUnique.mockResolvedValue(null);

      await expect(
        service.updateStatus(reviewId, {
          status: ReviewStatus.APPROVED,
        }),
      ).rejects.toThrow(NotFoundException);

      expect(prismaMock.review.update).not.toHaveBeenCalled();
    });

    it('should reject an unchanged review status', async () => {
      prismaMock.review.findUnique.mockResolvedValue({
        id: reviewId,
        status: ReviewStatus.APPROVED,
      });

      await expect(
        service.updateStatus(reviewId, {
          status: ReviewStatus.APPROVED,
        }),
      ).rejects.toThrow(BadRequestException);

      expect(prismaMock.review.update).not.toHaveBeenCalled();
    });
  });
});

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { Test, TestingModule } from '@nestjs/testing';

import { CategoriesService } from './categories.service.js';
import { PrismaService } from '../database/prisma.service.js';

describe('CategoriesService', () => {
  let service: CategoriesService;

  const mockPrismaService = {
    category: {
      findMany: vi.fn(),
      count: vi.fn(),
      findUnique: vi.fn(),
      findFirst: vi.fn(),
      update: vi.fn(),
    },
    $transaction: vi.fn(),
  };

  beforeEach(async () => {
    vi.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CategoriesService,
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
      ],
    }).compile();

    service = module.get<CategoriesService>(CategoriesService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('findAllForAdmin', () => {
    it('should return paginated categories with metadata', async () => {
      const categories = [
        {
          id: 'category-1',
          name: 'Clothing',
          slug: 'clothing',
          isActive: true,
          _count: {
            products: 5,
            children: 2,
          },
        },
      ];

      mockPrismaService.$transaction.mockResolvedValue([categories, 1]);

      await expect(
        service.findAllForAdmin({
          page: 1,
          limit: 20,
        }),
      ).resolves.toEqual({
        items: categories,
        meta: {
          total: 1,
          page: 1,
          limit: 20,
          totalPages: 1,
        },
      });

      expect(mockPrismaService.$transaction).toHaveBeenCalledTimes(1);
    });

    it('should apply search and active status filters', async () => {
      mockPrismaService.$transaction.mockResolvedValue([[], 0]);

      await service.findAllForAdmin({
        page: 1,
        limit: 20,
        search: 'clothing',
        isActive: false,
      });

      const findManyQuery =
        mockPrismaService.category.findMany.mock.calls[0][0];

      expect(findManyQuery.where).toMatchObject({
        isActive: false,
        OR: [
          { name: { contains: 'clothing', mode: 'insensitive' } },
          { slug: { contains: 'clothing', mode: 'insensitive' } },
        ],
      });
    });

    it('should apply sorting and pagination', async () => {
      mockPrismaService.$transaction.mockResolvedValue([[], 45]);

      await service.findAllForAdmin({
        page: 3,
        limit: 10,
        sortBy: 'name',
        sortOrder: 'desc',
      });

      const findManyQuery =
        mockPrismaService.category.findMany.mock.calls[0][0];

      expect(findManyQuery).toMatchObject({
        orderBy: { name: 'desc' },
        skip: 20,
        take: 10,
      });
    });
  });

  describe('update', () => {
    it('should reactivate an inactive category', async () => {
      const inactiveCategory = {
        id: 'category-1',
        slug: 'clothing',
        isActive: false,
      };

      const reactivatedCategory = {
        ...inactiveCategory,
        isActive: true,
      };

      mockPrismaService.category.findUnique.mockResolvedValue(inactiveCategory);
      mockPrismaService.category.update.mockResolvedValue(reactivatedCategory);

      await expect(
        service.update('category-1', {
          isActive: true,
        }),
      ).resolves.toEqual(reactivatedCategory);

      expect(mockPrismaService.category.update).toHaveBeenCalledWith({
        where: { id: 'category-1' },
        data: {
          name: undefined,
          slug: undefined,
          description: undefined,
          parentId: undefined,
          isActive: true,
          sortOrder: undefined,
        },
      });
    });
  });
});

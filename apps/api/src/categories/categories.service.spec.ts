import { describe, it, expect, vi, beforeEach } from 'vitest';
import { Test, TestingModule } from '@nestjs/testing';

import { CategoriesService } from './categories.service.js';
import { PrismaService } from '../database/prisma.service.js';

describe('CategoriesService', () => {
  let service: CategoriesService;

  const mockPrismaService = {
    category: {
      create: vi.fn(),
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

  describe('create', () => {
    const dto = {
      name: 'Electronics',
      slug: 'electronics',
      description: 'Electronic products',
      sortOrder: 1,
    };

    it('should create a category without a parent', async () => {
      const category = { id: 'category-1', ...dto };

      mockPrismaService.category.findUnique.mockResolvedValue(null);
      mockPrismaService.category.create.mockResolvedValue(category);

      await expect(service.create(dto)).resolves.toEqual(category);

      expect(mockPrismaService.category.create).toHaveBeenCalledWith({
        data: {
          ...dto,
          parentId: undefined,
        },
      });
    });

    it('should reject duplicate category slugs', async () => {
      mockPrismaService.category.findUnique.mockResolvedValue({
        id: 'existing-category',
        slug: dto.slug,
      });

      await expect(service.create(dto)).rejects.toThrow(
        'Category slug already exists',
      );

      expect(mockPrismaService.category.create).not.toHaveBeenCalled();
    });

    it('should create a category with a valid parent', async () => {
      const parentId = 'parent-category';
      const category = { id: 'child-category', ...dto, parentId };

      mockPrismaService.category.findUnique.mockResolvedValue(null);
      mockPrismaService.category.findFirst.mockResolvedValue({
        id: parentId,
        isActive: true,
      });
      mockPrismaService.category.create.mockResolvedValue(category);

      await expect(service.create({ ...dto, parentId })).resolves.toEqual(
        category,
      );
    });

    it('should reject an inactive or missing parent category', async () => {
      mockPrismaService.category.findUnique.mockResolvedValue(null);
      mockPrismaService.category.findFirst.mockResolvedValue(null);

      await expect(
        service.create({ ...dto, parentId: 'invalid-parent' }),
      ).rejects.toThrow('Parent category does not exist or is inactive');

      expect(mockPrismaService.category.create).not.toHaveBeenCalled();
    });
  });

  describe('findAll', () => {
    it('should return active categories with active children', async () => {
      const categories = [{ id: 'category-1', name: 'Electronics' }];

      mockPrismaService.category.findMany.mockResolvedValue(categories);

      await expect(service.findAll()).resolves.toEqual(categories);

      expect(mockPrismaService.category.findMany).toHaveBeenCalledWith({
        where: { isActive: true },
        include: {
          children: {
            where: { isActive: true },
            orderBy: { sortOrder: 'asc' },
          },
          _count: {
            select: { products: true },
          },
        },
        orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      });
    });
  });

  describe('findOne', () => {
    it('should return an active category by ID', async () => {
      const category = { id: 'category-1', name: 'Electronics' };

      mockPrismaService.category.findFirst.mockResolvedValue(category);

      await expect(service.findOne('category-1')).resolves.toEqual(category);
    });

    it('should throw when the category does not exist or is inactive', async () => {
      mockPrismaService.category.findFirst.mockResolvedValue(null);

      await expect(service.findOne('missing-id')).rejects.toThrow(
        'Category not found',
      );
    });
  });

  describe('findBySlug', () => {
    it('should return an active category by slug', async () => {
      const category = { id: 'category-1', slug: 'electronics' };

      mockPrismaService.category.findFirst.mockResolvedValue(category);

      await expect(service.findBySlug('electronics')).resolves.toEqual(
        category,
      );
    });

    it('should throw when the slug does not match an active category', async () => {
      mockPrismaService.category.findFirst.mockResolvedValue(null);

      await expect(service.findBySlug('missing-slug')).rejects.toThrow(
        'Category not found',
      );
    });
  });

  describe('update validation', () => {
    it('should throw when the category does not exist', async () => {
      mockPrismaService.category.findUnique.mockResolvedValue(null);

      await expect(
        service.update('missing-id', { name: 'Updated' }),
      ).rejects.toThrow('Category not found');
    });

    it('should reject a duplicate slug', async () => {
      mockPrismaService.category.findUnique
        .mockResolvedValueOnce({
          id: 'category-1',
          slug: 'electronics',
        })
        .mockResolvedValueOnce({
          id: 'category-2',
          slug: 'computers',
        });

      await expect(
        service.update('category-1', { slug: 'computers' }),
      ).rejects.toThrow('Category slug already exists');
    });

    it('should reject a category as its own parent', async () => {
      mockPrismaService.category.findUnique.mockResolvedValue({
        id: 'category-1',
        slug: 'electronics',
      });

      await expect(
        service.update('category-1', { parentId: 'category-1' }),
      ).rejects.toThrow('A category cannot be its own parent');
    });

    it('should reject an invalid parent category', async () => {
      mockPrismaService.category.findUnique.mockResolvedValue({
        id: 'category-1',
        slug: 'electronics',
      });
      mockPrismaService.category.findFirst.mockResolvedValue(null);

      await expect(
        service.update('category-1', { parentId: 'missing-parent' }),
      ).rejects.toThrow('Parent category does not exist or is inactive');
    });

    it('should reject circular category hierarchies', async () => {
      mockPrismaService.category.findUnique
        .mockResolvedValueOnce({
          id: 'category-1',
          slug: 'electronics',
        })
        .mockResolvedValueOnce({
          parentId: 'category-1',
        });

      mockPrismaService.category.findFirst.mockResolvedValue({
        id: 'category-2',
        isActive: true,
      });

      await expect(
        service.update('category-1', { parentId: 'category-2' }),
      ).rejects.toThrow('Circular category hierarchy is not allowed');

      expect(mockPrismaService.category.update).not.toHaveBeenCalled();
    });

    it('should allow removing a parent relationship', async () => {
      const category = {
        id: 'category-1',
        slug: 'electronics',
        parentId: 'parent-category',
      };

      mockPrismaService.category.findUnique.mockResolvedValue(category);
      mockPrismaService.category.update.mockResolvedValue({
        ...category,
        parentId: null,
      });

      await expect(
        service.update('category-1', { parentId: null }),
      ).resolves.toMatchObject({ parentId: null });
    });
  });

  describe('remove', () => {
    it('should reject a category that does not exist', async () => {
      mockPrismaService.category.findUnique.mockResolvedValue(null);

      await expect(service.remove('missing-id')).rejects.toThrow(
        'Category not found',
      );
    });

    it('should reject an already inactive category', async () => {
      mockPrismaService.category.findUnique.mockResolvedValue({
        id: 'category-1',
        isActive: false,
      });

      await expect(service.remove('category-1')).rejects.toThrow(
        'Category not found',
      );
    });

    it('should reject deletion when active children exist', async () => {
      mockPrismaService.category.findUnique.mockResolvedValue({
        id: 'category-1',
        isActive: true,
      });
      mockPrismaService.category.count.mockResolvedValue(2);

      await expect(service.remove('category-1')).rejects.toThrow(
        'Deactivate or reassign child categories first',
      );

      expect(mockPrismaService.category.update).not.toHaveBeenCalled();
    });

    it('should deactivate a category without active children', async () => {
      const category = {
        id: 'category-1',
        isActive: true,
      };

      mockPrismaService.category.findUnique.mockResolvedValue(category);
      mockPrismaService.category.count.mockResolvedValue(0);
      mockPrismaService.category.update.mockResolvedValue({
        ...category,
        isActive: false,
      });

      await expect(service.remove('category-1')).resolves.toEqual({
        ...category,
        isActive: false,
      });

      expect(mockPrismaService.category.update).toHaveBeenCalledWith({
        where: { id: 'category-1' },
        data: { isActive: false },
      });
    });
  });
});

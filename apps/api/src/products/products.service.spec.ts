import { describe, it, expect, vi, beforeEach } from 'vitest';
import { Test, TestingModule } from '@nestjs/testing';

import { ProductsService } from './products.service.js';
import { PrismaService } from '../database/prisma.service.js';
import { InventoryService } from '../inventory/inventory.service.js';
import { UploadsService } from '../uploads/uploads.service.js';
import { ProductStatus } from '../generated/prisma/enums.js';
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';

describe('ProductsService', () => {
  let service: ProductsService;

  const mockPrismaService = {
    product: {
      create: vi.fn(),
      findMany: vi.fn(),
      count: vi.fn(),
      findFirst: vi.fn(),
      findUnique: vi.fn(),
      update: vi.fn(),
    },
    category: {
      findFirst: vi.fn(),
    },
    productVariant: {
      findMany: vi.fn(),
      findFirst: vi.fn(),
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
    productImage: {
      findFirst: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
      delete: vi.fn(),
    },
    $queryRaw: vi.fn(),
    $transaction: vi.fn(),
  };

  const mockUploadsService = {
    uploadImage: vi.fn(),
    deleteImage: vi.fn(),
  };

  beforeEach(async () => {
    vi.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ProductsService,
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
        {
          provide: InventoryService,
          useValue: {},
        },
        {
          provide: UploadsService,
          useValue: mockUploadsService,
        },
      ],
    }).compile();
    service = module.get<ProductsService>(ProductsService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('findOne', () => {
    const productId = 'product-1';

    it('should return an active product by ID with its category', async () => {
      const product = {
        id: productId,
        name: 'Premium T-Shirt',
        slug: 'premium-t-shirt',
        status: 'ACTIVE',
        deletedAt: null,
        category: {
          id: 'category-1',
          name: 'Clothing',
          isActive: true,
        },
        images: [],
        variants: [],
        reviews: [{ rating: 5 }, { rating: 4 }],
      };

      mockPrismaService.product.findFirst.mockResolvedValue(product);

      const { reviews: _reviews, ...productData } = product;

      await expect(service.findOne(productId)).resolves.toEqual({
        ...productData,
        ratingSummary: {
          average: 4.5,
          count: 2,
        },
      });

      expect(mockPrismaService.product.findFirst).toHaveBeenCalledWith({
        where: {
          id: productId,
          status: 'ACTIVE',
          deletedAt: null,
          category: {
            isActive: true,
          },
        },
        include: {
          category: true,
          images: {
            orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
          },
          variants: {
            where: { isActive: true },
            include: { inventory: true },
            orderBy: [{ price: 'asc' }, { id: 'asc' }],
          },
          reviews: {
            where: { status: 'APPROVED' },
            select: { rating: true },
          },
        },
      });
    });

    it('should throw NotFoundException when product does not exist or is unavailable', async () => {
      mockPrismaService.product.findFirst.mockResolvedValue(null);

      await expect(service.findOne(productId)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('findBySlug', () => {
    const slug = 'premium-t-shirt';

    it('should return an active product by slug with its details', async () => {
      const product = {
        id: 'product-1',
        name: 'Premium T-Shirt',
        slug,
        status: 'ACTIVE',
        deletedAt: null,
        category: {
          id: 'category-1',
          name: 'Clothing',
          isActive: true,
        },
        images: [],
        variants: [],
        reviews: [{ rating: 5 }, { rating: 4 }],
      };

      mockPrismaService.product.findFirst.mockResolvedValue(product);

      const { reviews: _reviews, ...productData } = product;
      

      await expect(service.findBySlug(slug)).resolves.toEqual({
        ...productData,
        ratingSummary: {
          average: 4.5,
          count: 2,
        },
      });

      expect(mockPrismaService.product.findFirst).toHaveBeenCalledWith({
        where: {
          slug,
          status: 'ACTIVE',
          deletedAt: null,
          category: {
            isActive: true,
          },
        },
        include: {
          category: true,
          images: {
            orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
          },
          variants: {
            where: { isActive: true },
            include: { inventory: true },
            orderBy: [{ price: 'asc' }, { id: 'asc' }],
          },
          reviews: {
            where: { status: 'APPROVED' },
            select: { rating: true },
          },
        },
      });
    });

    it('should throw NotFoundException when product does not exist or is unavailable', async () => {
      mockPrismaService.product.findFirst.mockResolvedValue(null);

      await expect(service.findBySlug(slug)).rejects.toThrow(NotFoundException);
    });
  });

  describe('findAll', () => {
    const query = {
      page: 1,
      limit: 12,
      sortBy: 'createdAt' as const,
      sortOrder: 'desc' as const,
    };

    const catalogueRows = [
      {
        id: 'product-1',
        name: 'Premium T-Shirt',
        created_at: new Date('2026-12-01T10:00:00.000Z'),
        min_price: '999.00',
        variant_ids: ['variant-1'],
        total: 1n,
      },
    ];

    const hydratedProducts = [
      {
        id: 'product-1',
        name: 'Premium T-Shirt',
        category: { id: 'category-1', name: 'Clothing' },
        images: [],
        variants: [
          {
            id: 'variant-1',
            price: '999.00',
            isActive: true,
            inventory: {
              quantity: 10,
              reservedQuantity: 2,
            },
          },
        ],
        reviews: [{ rating: 5 }, { rating: 4 }],
      },
    ];

    beforeEach(() => {
      mockPrismaService.$queryRaw.mockResolvedValue(catalogueRows);
      mockPrismaService.product.findMany.mockResolvedValue(hydratedProducts);
    });

    it('should return paginated catalogue products with metadata', async () => {
      await expect(service.findAll(query)).resolves.toMatchObject({
        items: [
          {
            id: 'product-1',
            name: 'Premium T-Shirt',
            ratingSummary: {
              average: 4.5,
              count: 2,
            },
          },
        ],
        meta: {
          total: 1,
          page: 1,
          limit: 12,
          totalPages: 1,
        },
      });

      expect(mockPrismaService.$queryRaw).toHaveBeenCalledTimes(1);
      expect(mockPrismaService.product.findMany).toHaveBeenCalledTimes(1);
    });

    it('should return an empty result without hydrating products', async () => {
      mockPrismaService.$queryRaw.mockResolvedValue([]);

      await expect(service.findAll(query)).resolves.toEqual({
        items: [],
        meta: {
          total: 0,
          page: 1,
          limit: 12,
          totalPages: 0,
        },
      });

      expect(mockPrismaService.product.findMany).not.toHaveBeenCalled();
    });

    it('should convert PostgreSQL bigint total into a number', async () => {
      mockPrismaService.$queryRaw.mockResolvedValue([
        {
          ...catalogueRows[0],
          total: 25n,
        },
      ]);

      mockPrismaService.product.findMany.mockResolvedValue(hydratedProducts);

      const result = await service.findAll(query);

      expect(result.meta.total).toBe(25);
      expect(result.meta.totalPages).toBe(3);
    });

    it('should preserve PostgreSQL product ordering', async () => {
      mockPrismaService.$queryRaw.mockResolvedValue([
        {
          ...catalogueRows[0],
          id: 'product-2',
          total: 2n,
        },
        {
          ...catalogueRows[0],
          id: 'product-1',
          total: 2n,
        },
      ]);

      mockPrismaService.product.findMany.mockResolvedValue([
        { ...hydratedProducts[0], id: 'product-1' },
        { ...hydratedProducts[0], id: 'product-2' },
      ]);

      const result = await service.findAll(query);

      expect(result.items.map((item) => item.id)).toEqual([
        'product-2',
        'product-1',
      ]);
    });

    it('should fetch only selected active variants', async () => {
      await service.findAll(query);

      expect(mockPrismaService.product.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            id: { in: ['product-1'] },
          },
          include: expect.objectContaining({
            variants: expect.objectContaining({
              where: {
                id: { in: ['variant-1'] },
                isActive: true,
              },
              include: {
                inventory: true,
              },
            }),
            reviews: {
              where: { status: 'APPROVED' },
              select: { rating: true },
            },
          }),
        }),
      );
    });

    it('should skip catalogue rows when hydrated product is missing', async () => {
      mockPrismaService.$queryRaw.mockResolvedValue(catalogueRows);
      mockPrismaService.product.findMany.mockResolvedValue([]);

      await expect(service.findAll(query)).resolves.toMatchObject({
        items: [],
        meta: {
          total: 1,
          page: 1,
          limit: 12,
          totalPages: 1,
        },
      });

      expect(mockPrismaService.product.findMany).toHaveBeenCalledTimes(1);
    });
  });

  describe('findAllForAdmin', () => {
    it('should return paginated products with metadata', async () => {
      const products = [
        {
          id: 'product-1',
          name: 'Premium T-Shirt',
          slug: 'premium-t-shirt',
          category: {
            id: 'category-1',
            name: 'Clothing',
          },
          _count: {
            variants: 2,
            images: 3,
          },
        },
      ];

      mockPrismaService.$transaction.mockResolvedValue([products, 1]);

      await expect(
        service.findAllForAdmin({
          page: 1,
          limit: 20,
        }),
      ).resolves.toEqual({
        items: products,
        meta: {
          total: 1,
          page: 1,
          limit: 20,
          totalPages: 1,
        },
      });

      expect(mockPrismaService.$transaction).toHaveBeenCalledTimes(1);
    });

    it('should apply sorting and pagination', async () => {
      mockPrismaService.product.findMany.mockResolvedValue([]);
      mockPrismaService.product.count.mockResolvedValue(45);
      mockPrismaService.$transaction.mockResolvedValue([[], 45]);

      await service.findAllForAdmin({
        page: 3,
        limit: 10,
        sortBy: 'name',
        sortOrder: 'asc',
      });

      const findManyQuery = mockPrismaService.product.findMany.mock.calls[0][0];

      expect(findManyQuery).toMatchObject({
        orderBy: { name: 'asc' },
        skip: 20,
        take: 10,
      });
    });
  });

  describe('findAllVariants', () => {
    const productId = 'product-1';

    it('should return all product variants with inventory', async () => {
      const variants = [
        {
          id: 'variant-1',
          productId,
          sku: 'TSHIRT-M',
          inventory: {
            quantity: 20,
            reservedQuantity: 2,
          },
        },
        {
          id: 'variant-2',
          productId,
          sku: 'TSHIRT-L',
          inventory: {
            quantity: 15,
            reservedQuantity: 1,
          },
        },
      ];

      mockPrismaService.product.findFirst.mockResolvedValue({
        id: productId,
      });

      mockPrismaService.productVariant.findMany.mockResolvedValue(variants);

      await expect(service.findAllVariants(productId)).resolves.toEqual(
        variants,
      );

      expect(mockPrismaService.product.findFirst).toHaveBeenCalledWith({
        where: {
          id: productId,
          deletedAt: null,
        },
        select: {
          id: true,
        },
      });

      expect(mockPrismaService.productVariant.findMany).toHaveBeenCalledWith({
        where: { productId },
        include: { inventory: true },
        orderBy: { createdAt: 'asc' },
      });
    });

    it('should return an empty array when no variants exist', async () => {
      mockPrismaService.product.findFirst.mockResolvedValue({
        id: productId,
      });

      mockPrismaService.productVariant.findMany.mockResolvedValue([]);

      await expect(service.findAllVariants(productId)).resolves.toEqual([]);
    });

    it('should throw NotFoundException when product does not exist', async () => {
      mockPrismaService.product.findFirst.mockResolvedValue(null);

      await expect(service.findAllVariants(productId)).rejects.toThrow(
        NotFoundException,
      );

      expect(mockPrismaService.productVariant.findMany).not.toHaveBeenCalled();
    });
  });

  describe('create', () => {
    const dto = {
      name: 'Premium T-Shirt',
      slug: 'premium-t-shirt',
      description: 'Premium cotton T-shirt',
      categoryId: 'category-1',
      status: ProductStatus.DRAFT,
    };

    beforeEach(() => {
      mockPrismaService.product.findUnique.mockResolvedValue(null);

      mockPrismaService.category.findFirst.mockResolvedValue({
        id: 'category-1',
        isActive: true,
      });

      mockPrismaService.product.create.mockResolvedValue({
        id: 'product-1',
        ...dto,
      });
    });

    it('should create a product successfully', async () => {
      await expect(service.create(dto)).resolves.toMatchObject({
        id: 'product-1',
        name: 'Premium T-Shirt',
        slug: 'premium-t-shirt',
      });

      expect(mockPrismaService.product.create).toHaveBeenCalledWith({
        data: {
          name: dto.name,
          slug: dto.slug,
          description: dto.description,
          categoryId: dto.categoryId,
          status: dto.status,
        },
        include: {
          category: true,
        },
      });
    });

    it('should reject duplicate product slugs', async () => {
      mockPrismaService.product.findUnique.mockResolvedValue({
        id: 'existing-product',
        slug: dto.slug,
      });

      await expect(service.create(dto)).rejects.toThrow(
        'Product slug already exists',
      );

      expect(mockPrismaService.product.create).not.toHaveBeenCalled();
    });

    it('should reject inactive or missing categories', async () => {
      mockPrismaService.category.findFirst.mockResolvedValue(null);

      await expect(service.create(dto)).rejects.toThrow(
        'Category does not exist or is inactive',
      );

      expect(mockPrismaService.product.create).not.toHaveBeenCalled();
    });
  });

  describe('createVariant', () => {
    const productId = 'product-1';

    const dto = {
      sku: 'IPH17PRO-256-BLK',
      name: '256GB Black',
      price: '1299.00',
      inventory: {
        quantity: 10,
      },
    };

    beforeEach(() => {
      mockPrismaService.product.findFirst.mockResolvedValue({
        id: productId,
      });

      mockPrismaService.productVariant.findUnique.mockResolvedValue(null);
    });

    it('should create a variant with initial inventory', async () => {
      const createdVariant = {
        id: 'variant-1',
        ...dto,
        productId,
      };

      mockPrismaService.$transaction.mockImplementation(async (callback) =>
        callback({
          productVariant: {
            create: vi.fn().mockResolvedValue(createdVariant),
          },
        }),
      );

      await expect(service.createVariant(productId, dto)).resolves.toEqual(
        createdVariant,
      );
    });

    it('should throw NotFoundException when product does not exist', async () => {
      mockPrismaService.product.findFirst.mockResolvedValue(null);

      await expect(service.createVariant(productId, dto)).rejects.toThrow(
        'Product not found',
      );
    });

    it('should reject duplicate variant SKU', async () => {
      mockPrismaService.productVariant.findUnique.mockResolvedValue({
        id: 'existing-variant',
      });

      await expect(service.createVariant(productId, dto)).rejects.toThrow(
        'Variant SKU already exists',
      );
    });

    it('should reject compare-at price lower than selling price', async () => {
      const invalidDto = {
        ...dto,
        compareAtPrice: '999.00',
      };

      await expect(
        service.createVariant(productId, invalidDto),
      ).rejects.toThrow('Compare-at price must be greater than selling price');
    });

    it('should convert Prisma P2002 error into ConflictException', async () => {
      const error = new Prisma.PrismaClientKnownRequestError(
        'Unique constraint failed',
        {
          code: 'P2002',
          clientVersion: '7.10.1',
        },
      );

      mockPrismaService.$transaction.mockRejectedValue(error);

      await expect(service.createVariant(productId, dto)).rejects.toThrow(
        ConflictException,
      );
    });

    it('should rethrow unexpected database errors', async () => {
      const error = new Error('Database connection failed');

      mockPrismaService.$transaction.mockRejectedValue(error);

      await expect(service.createVariant(productId, dto)).rejects.toBe(error);
    });

    it('should default lowStockThreshold to 5 when not provided', async () => {
      const createMock = vi.fn().mockResolvedValue({
        id: 'variant-1',
        ...dto,
        productId,
      });

      mockPrismaService.$transaction.mockImplementation(async (callback) =>
        callback({
          productVariant: {
            create: createMock,
          },
        }),
      );

      await service.createVariant(productId, dto);

      expect(createMock).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            inventory: {
              create: {
                quantity: 10,
                lowStockThreshold: 5,
              },
            },
          }),
        }),
      );
    });
  });

  describe('updateVariant', () => {
    const productId = 'product-1';
    const variantId = 'variant-1';

    const existingVariant = {
      id: variantId,
      sku: 'IPH17PRO-256-BLK',
      name: '256GB Black',
      price: { toString: () => '1299.00' },
      compareAtPrice: { toString: () => '1399.00' },
    };

    beforeEach(() => {
      mockPrismaService.product.findFirst.mockResolvedValue({
        id: productId,
      });
      mockPrismaService.productVariant.findFirst.mockResolvedValue(
        existingVariant,
      );
      mockPrismaService.productVariant.update.mockResolvedValue({
        ...existingVariant,
        name: '256GB Natural Titanium',
      });
    });

    it('should update variant details', async () => {
      await expect(
        service.updateVariant(productId, variantId, {
          name: '256GB Natural Titanium',
        }),
      ).resolves.toMatchObject({
        name: '256GB Natural Titanium',
      });

      expect(mockPrismaService.productVariant.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: variantId },
          data: { name: '256GB Natural Titanium' },
        }),
      );
    });

    it('should reject duplicate SKU', async () => {
      mockPrismaService.productVariant.findUnique.mockResolvedValue({
        id: 'another-variant',
      });

      await expect(
        service.updateVariant(productId, variantId, {
          sku: 'ANOTHER-SKU',
        }),
      ).rejects.toThrow('Variant SKU already exists');
    });

    it('should reject compare-at price lower than selling price', async () => {
      await expect(
        service.updateVariant(productId, variantId, {
          compareAtPrice: '999.00',
        }),
      ).rejects.toThrow('Compare-at price must be greater than selling price');
    });

    it('should throw when variant does not belong to product', async () => {
      mockPrismaService.productVariant.findFirst.mockResolvedValue(null);

      await expect(
        service.updateVariant(productId, variantId, {
          name: 'Updated Name',
        }),
      ).rejects.toThrow('Product variant not found');
    });

    it('should throw when product does not exist', async () => {
      mockPrismaService.product.findFirst.mockResolvedValue(null);

      await expect(
        service.updateVariant(productId, variantId, {
          name: 'Updated Name',
        }),
      ).rejects.toThrow('Product not found');

      expect(mockPrismaService.productVariant.findFirst).not.toHaveBeenCalled();
    });

    it('should skip duplicate SKU lookup when SKU is unchanged', async () => {
      await service.updateVariant(productId, variantId, {
        sku: existingVariant.sku,
      });

      expect(
        mockPrismaService.productVariant.findUnique,
      ).not.toHaveBeenCalled();
    });

    it('should update when the new SKU is available', async () => {
      mockPrismaService.productVariant.findUnique.mockResolvedValue(null);

      await service.updateVariant(productId, variantId, {
        sku: 'IPH17PRO-512-BLK',
      });

      expect(mockPrismaService.productVariant.findUnique).toHaveBeenCalledWith({
        where: { sku: 'IPH17PRO-512-BLK' },
      });

      expect(mockPrismaService.productVariant.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: { sku: 'IPH17PRO-512-BLK' },
        }),
      );
    });

    it('should allow clearing compare-at price and updating attributes', async () => {
      await service.updateVariant(productId, variantId, {
        compareAtPrice: null,
        attributes: { color: 'Black', storage: '256GB' },
      });

      expect(mockPrismaService.productVariant.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: {
            compareAtPrice: null,
            attributes: {
              color: 'Black',
              storage: '256GB',
            },
          },
        }),
      );
    });
  });

  describe('updateVariantStatus', () => {
    const productId = 'product-1';
    const variantId = 'variant-1';

    beforeEach(() => {
      mockPrismaService.product.findFirst.mockResolvedValue({
        id: productId,
      });

      mockPrismaService.productVariant.findFirst.mockResolvedValue({
        id: variantId,
      });

      mockPrismaService.productVariant.update.mockResolvedValue({
        id: variantId,
        isActive: false,
      });
    });

    it('should deactivate a variant', async () => {
      await expect(
        service.updateVariantStatus(productId, variantId, false),
      ).resolves.toMatchObject({
        id: variantId,
        isActive: false,
      });

      expect(mockPrismaService.productVariant.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: variantId },
          data: { isActive: false },
        }),
      );
    });

    it('should activate a variant', async () => {
      mockPrismaService.productVariant.update.mockResolvedValue({
        id: variantId,
        isActive: true,
      });

      await expect(
        service.updateVariantStatus(productId, variantId, true),
      ).resolves.toMatchObject({
        id: variantId,
        isActive: true,
      });
    });

    it('should throw when product does not exist', async () => {
      mockPrismaService.product.findFirst.mockResolvedValue(null);

      await expect(
        service.updateVariantStatus(productId, variantId, false),
      ).rejects.toThrow('Product not found');
    });

    it('should throw when variant does not exist', async () => {
      mockPrismaService.productVariant.findFirst.mockResolvedValue(null);

      await expect(
        service.updateVariantStatus(productId, variantId, false),
      ).rejects.toThrow('Product variant not found');
    });
  });

  describe('createImage', () => {
    const productId = 'product-1';

    const dto = {
      imageUrl: 'https://cdn.example.com/products/phone.jpg',
      altText: 'Black smartphone',
      sortOrder: 0,
      isPrimary: true,
    };

    beforeEach(() => {
      mockPrismaService.product.findFirst.mockResolvedValue({
        id: productId,
      });

      mockPrismaService.$transaction.mockImplementation(async (callback) =>
        callback({
          productImage: {
            updateMany: vi.fn().mockResolvedValue({ count: 1 }),
            create: vi.fn().mockResolvedValue({
              id: 'image-1',
              productId,
              ...dto,
            }),
          },
        }),
      );
    });

    it('should create a product image', async () => {
      await expect(service.createImage(productId, dto)).resolves.toMatchObject({
        id: 'image-1',
        productId,
        imageUrl: dto.imageUrl,
        isPrimary: true,
      });

      expect(mockPrismaService.$transaction).toHaveBeenCalledTimes(1);
    });

    it('should throw when product does not exist', async () => {
      mockPrismaService.product.findFirst.mockResolvedValue(null);

      await expect(service.createImage(productId, dto)).rejects.toThrow(
        'Product not found',
      );
    });
  });

  describe('update', () => {
    const productId = 'product-1';

    const existingProduct = {
      id: productId,
      slug: 'old-t-shirt',
    };

    it('should update a product successfully', async () => {
      const dto = {
        name: 'Updated T-Shirt',
        slug: 'updated-t-shirt',
        description: 'Updated description',
        categoryId: 'category-2',
        status: ProductStatus.ACTIVE,
      };

      const category = {
        id: 'category-2',
        isActive: true,
      };

      const updatedProduct = {
        id: productId,
        ...dto,
        category,
      };

      mockPrismaService.product.findFirst.mockResolvedValue(existingProduct);
      mockPrismaService.product.findUnique.mockResolvedValue(null);
      mockPrismaService.category.findFirst.mockResolvedValue(category);
      mockPrismaService.product.update.mockResolvedValue(updatedProduct);

      await expect(service.update(productId, dto)).resolves.toEqual(
        updatedProduct,
      );

      expect(mockPrismaService.product.update).toHaveBeenCalledWith({
        where: { id: productId },
        data: dto,
        include: { category: true },
      });
    });

    it('should throw NotFoundException when product does not exist', async () => {
      mockPrismaService.product.findFirst.mockResolvedValue(null);

      await expect(
        service.update(productId, { name: 'Updated T-Shirt' }),
      ).rejects.toThrow(NotFoundException);

      expect(mockPrismaService.product.update).not.toHaveBeenCalled();
    });

    it('should throw ConflictException when the new slug already exists', async () => {
      mockPrismaService.product.findFirst.mockResolvedValue(existingProduct);
      mockPrismaService.product.findUnique.mockResolvedValue({
        id: 'another-product',
        slug: 'existing-slug',
      });

      await expect(
        service.update(productId, { slug: 'existing-slug' }),
      ).rejects.toThrow(ConflictException);

      expect(mockPrismaService.product.update).not.toHaveBeenCalled();
    });

    it('should throw BadRequestException when category does not exist or is inactive', async () => {
      mockPrismaService.product.findFirst.mockResolvedValue(existingProduct);
      mockPrismaService.category.findFirst.mockResolvedValue(null);

      await expect(
        service.update(productId, { categoryId: 'inactive-category' }),
      ).rejects.toThrow(BadRequestException);

      expect(mockPrismaService.product.update).not.toHaveBeenCalled();
    });

    it('should update without checking slug or category when they are unchanged', async () => {
      const dto = { name: 'Updated T-Shirt' };
      const updatedProduct = {
        id: productId,
        name: dto.name,
      };

      mockPrismaService.product.findFirst.mockResolvedValue(existingProduct);
      mockPrismaService.product.update.mockResolvedValue(updatedProduct);

      await expect(service.update(productId, dto)).resolves.toEqual(
        updatedProduct,
      );

      expect(mockPrismaService.product.findUnique).not.toHaveBeenCalled();
      expect(mockPrismaService.category.findFirst).not.toHaveBeenCalled();
    });
  });

  describe('updateImage', () => {
    const productId = 'product-1';
    const imageId = 'image-1';

    beforeEach(() => {
      mockPrismaService.product.findFirst.mockResolvedValue({
        id: productId,
      });

      mockPrismaService.productImage.findFirst.mockResolvedValue({
        id: imageId,
      });

      mockPrismaService.$transaction.mockImplementation(async (callback) =>
        callback({
          productImage: {
            updateMany: vi.fn().mockResolvedValue({ count: 1 }),
            update: vi.fn().mockResolvedValue({
              id: imageId,
              productId,
              altText: 'Updated smartphone image',
              isPrimary: true,
            }),
          },
        }),
      );
    });

    it('should update image details and set it as primary', async () => {
      await expect(
        service.updateImage(productId, imageId, {
          altText: 'Updated smartphone image',
          isPrimary: true,
        }),
      ).resolves.toMatchObject({
        id: imageId,
        altText: 'Updated smartphone image',
        isPrimary: true,
      });

      expect(mockPrismaService.$transaction).toHaveBeenCalledTimes(1);
    });

    it('should throw when product does not exist', async () => {
      mockPrismaService.product.findFirst.mockResolvedValue(null);

      await expect(
        service.updateImage(productId, imageId, {
          altText: 'Updated image',
        }),
      ).rejects.toThrow('Product not found');
    });

    it('should throw when image does not belong to product', async () => {
      mockPrismaService.productImage.findFirst.mockResolvedValue(null);

      await expect(
        service.updateImage(productId, imageId, {
          altText: 'Updated image',
        }),
      ).rejects.toThrow('Product image not found');
    });

    it('should update imageUrl and sortOrder when provided', async () => {
      mockPrismaService.productImage.findFirst.mockResolvedValue({
        id: imageId,
        productId,
      });

      const updatedImage = {
        id: imageId,
        imageUrl: 'https://cdn.example.com/updated-image.webp',
        sortOrder: 3,
      };

      mockPrismaService.$transaction.mockImplementation(async (callback) =>
        callback({
          productImage: {
            update: vi.fn().mockResolvedValue(updatedImage),
            updateMany: vi.fn(),
          },
        } as never),
      );

      await service.updateImage(productId, imageId, {
        imageUrl: updatedImage.imageUrl,
        sortOrder: updatedImage.sortOrder,
      });

      expect(mockPrismaService.$transaction).toHaveBeenCalled();
    });
  });

  describe('remove', () => {
    const productId = 'product-1';

    it('should soft-delete a product successfully', async () => {
      const existingProduct = {
        id: productId,
        name: 'Premium T-Shirt',
        deletedAt: null,
      };

      const deletedProduct = {
        ...existingProduct,
        deletedAt: new Date(),
      };

      mockPrismaService.product.findFirst.mockResolvedValue(existingProduct);
      mockPrismaService.product.update.mockResolvedValue(deletedProduct);

      const result = await service.remove(productId);

      expect(result).toEqual(deletedProduct);

      expect(mockPrismaService.product.findFirst).toHaveBeenCalledWith({
        where: {
          id: productId,
          deletedAt: null,
        },
      });

      expect(mockPrismaService.product.update).toHaveBeenCalledWith({
        where: { id: productId },
        data: {
          deletedAt: expect.any(Date),
        },
      });
    });

    it('should throw NotFoundException when product does not exist', async () => {
      mockPrismaService.product.findFirst.mockResolvedValue(null);

      await expect(service.remove(productId)).rejects.toThrow(
        NotFoundException,
      );

      expect(mockPrismaService.product.update).not.toHaveBeenCalled();
    });

    it('should throw NotFoundException when product is already deleted', async () => {
      mockPrismaService.product.findFirst.mockResolvedValue(null);

      await expect(service.remove(productId)).rejects.toThrow(
        NotFoundException,
      );

      expect(mockPrismaService.product.findFirst).toHaveBeenCalledWith({
        where: {
          id: productId,
          deletedAt: null,
        },
      });
    });
  });

  describe('removeImage', () => {
    const productId = 'product-1';
    const imageId = 'image-1';

    beforeEach(() => {
      mockPrismaService.product.findFirst.mockResolvedValue({
        id: productId,
      });

      mockPrismaService.productImage.findFirst.mockResolvedValue({
        id: imageId,
      });

      mockPrismaService.productImage.delete.mockResolvedValue({
        id: imageId,
      });
    });

    it('should delete a product image', async () => {
      await expect(service.removeImage(productId, imageId)).resolves.toEqual({
        message: 'Product image deleted successfully',
      });

      expect(mockPrismaService.productImage.delete).toHaveBeenCalledWith({
        where: { id: imageId },
      });
    });

    it('should throw when product does not exist', async () => {
      mockPrismaService.product.findFirst.mockResolvedValue(null);

      await expect(service.removeImage(productId, imageId)).rejects.toThrow(
        'Product not found',
      );
    });

    it('should throw when image does not belong to product', async () => {
      mockPrismaService.productImage.findFirst.mockResolvedValue(null);

      await expect(service.removeImage(productId, imageId)).rejects.toThrow(
        'Product image not found',
      );
    });

    it('should delete the Cloudinary image when publicId exists', async () => {
      mockPrismaService.productImage.findFirst.mockResolvedValue({
        id: imageId,
        publicId: 'products/image-123',
      });

      mockPrismaService.productImage.delete.mockResolvedValue({});
      mockUploadsService.deleteImage.mockResolvedValue(undefined);

      await service.removeImage(productId, imageId);

      expect(mockUploadsService.deleteImage).toHaveBeenCalledWith(
        'products/image-123',
      );
    });

    it('should not fail when Cloudinary cleanup fails', async () => {
      mockPrismaService.productImage.findFirst.mockResolvedValue({
        id: imageId,
        publicId: 'products/image-123',
      });

      mockPrismaService.productImage.delete.mockResolvedValue({});
      mockUploadsService.deleteImage.mockRejectedValue(
        new Error('Cloudinary unavailable'),
      );

      await expect(service.removeImage(productId, imageId)).resolves.toEqual({
        message: 'Product image deleted successfully',
      });

      expect(mockPrismaService.productImage.delete).toHaveBeenCalled();
    });
  });

  describe('restoreProduct', () => {
    const productId = 'product-1';

    beforeEach(() => {
      mockPrismaService.product.findFirst.mockResolvedValue({
        id: productId,
        deletedAt: new Date(),
      });

      mockPrismaService.product.update.mockResolvedValue({
        id: productId,
        deletedAt: null,
      });
    });

    it('should restore a soft-deleted product', async () => {
      await expect(service.restoreProduct(productId)).resolves.toMatchObject({
        id: productId,
        deletedAt: null,
      });

      expect(mockPrismaService.product.update).toHaveBeenCalledWith({
        where: { id: productId },
        data: { deletedAt: null },
      });
    });

    it('should throw when deleted product does not exist', async () => {
      mockPrismaService.product.findFirst.mockResolvedValue(null);

      await expect(service.restoreProduct(productId)).rejects.toThrow(
        'Deleted product not found',
      );
    });
  });

  describe('archiveProduct', () => {
    const productId = 'product-1';

    it('should archive a product successfully', async () => {
      const existingProduct = {
        id: productId,
        status: 'ACTIVE',
        deletedAt: null,
      };

      const archivedProduct = {
        ...existingProduct,
        status: 'ARCHIVED',
      };

      mockPrismaService.product.findFirst.mockResolvedValue(existingProduct);
      mockPrismaService.product.update.mockResolvedValue(archivedProduct);

      await expect(service.archiveProduct(productId)).resolves.toEqual(
        archivedProduct,
      );

      expect(mockPrismaService.product.findFirst).toHaveBeenCalledWith({
        where: {
          id: productId,
          deletedAt: null,
        },
      });

      expect(mockPrismaService.product.update).toHaveBeenCalledWith({
        where: { id: productId },
        data: {
          status: 'ARCHIVED',
        },
      });
    });

    it('should throw NotFoundException when product does not exist', async () => {
      mockPrismaService.product.findFirst.mockResolvedValue(null);

      await expect(service.archiveProduct(productId)).rejects.toThrow(
        NotFoundException,
      );

      expect(mockPrismaService.product.update).not.toHaveBeenCalled();
    });

    it('should throw BadRequestException when product is already archived', async () => {
      mockPrismaService.product.findFirst.mockResolvedValue({
        id: productId,
        status: 'ARCHIVED',
        deletedAt: null,
      });

      await expect(service.archiveProduct(productId)).rejects.toThrow(
        BadRequestException,
      );

      expect(mockPrismaService.product.update).not.toHaveBeenCalled();
    });
  });

  describe('restoreArchivedProduct', () => {
    const productId = 'product-1';

    it('should restore an archived product to DRAFT', async () => {
      const archivedProduct = {
        id: productId,
        status: 'ARCHIVED',
        deletedAt: null,
      };

      const restoredProduct = {
        ...archivedProduct,
        status: 'DRAFT',
      };

      mockPrismaService.product.findFirst.mockResolvedValue(archivedProduct);
      mockPrismaService.product.update.mockResolvedValue(restoredProduct);

      await expect(service.restoreArchivedProduct(productId)).resolves.toEqual(
        restoredProduct,
      );

      expect(mockPrismaService.product.findFirst).toHaveBeenCalledWith({
        where: {
          id: productId,
          status: 'ARCHIVED',
          deletedAt: null,
        },
      });

      expect(mockPrismaService.product.update).toHaveBeenCalledWith({
        where: { id: productId },
        data: { status: 'DRAFT' },
      });
    });

    it('should throw NotFoundException when archived product does not exist', async () => {
      mockPrismaService.product.findFirst.mockResolvedValue(null);

      await expect(service.restoreArchivedProduct(productId)).rejects.toThrow(
        NotFoundException,
      );

      expect(mockPrismaService.product.update).not.toHaveBeenCalled();
    });

    it('should not restore a product that is not archived', async () => {
      mockPrismaService.product.findFirst.mockResolvedValue(null);

      await expect(service.restoreArchivedProduct(productId)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('createUploadedImage', () => {
    const productId = 'product-1';

    const file = {
      originalname: 'product.webp',
      mimetype: 'image/webp',
      buffer: Buffer.from('test-image'),
    } as Express.Multer.File;

    const dto = {
      altText: 'Premium T-Shirt',
      isPrimary: true,
      sortOrder: 1,
    };

    const uploadedImage = {
      imageUrl: 'https://cloudinary.com/product.webp',
      publicId: 'products/product-123',
    };

    it('should upload an image and create its database record', async () => {
      const createdImage = {
        id: 'image-1',
        productId,
        imageUrl: uploadedImage.imageUrl,
        publicId: uploadedImage.publicId,
        altText: dto.altText,
        isPrimary: dto.isPrimary,
        sortOrder: dto.sortOrder,
        createdAt: new Date(),
      };

      mockUploadsService.uploadImage.mockResolvedValue(uploadedImage);

      const createImageSpy = vi
        .spyOn(service, 'createImage')
        .mockResolvedValue(createdImage);

      await expect(
        service.createUploadedImage(productId, file, dto),
      ).resolves.toEqual(createdImage);

      expect(mockUploadsService.uploadImage).toHaveBeenCalledWith(file);

      expect(createImageSpy).toHaveBeenCalledWith(
        productId,
        {
          ...dto,
          imageUrl: uploadedImage.imageUrl,
        },
        uploadedImage.publicId,
      );

      expect(mockUploadsService.deleteImage).not.toHaveBeenCalled();
    });

    it('should delete the uploaded image when database creation fails', async () => {
      const error = new Error('Database creation failed');

      mockUploadsService.uploadImage.mockResolvedValue(uploadedImage);
      mockUploadsService.deleteImage.mockResolvedValue(undefined);

      vi.spyOn(service, 'createImage').mockRejectedValue(error);

      await expect(
        service.createUploadedImage(productId, file, dto),
      ).rejects.toThrow(error);

      expect(mockUploadsService.deleteImage).toHaveBeenCalledWith(
        uploadedImage.publicId,
      );
    });

    it('should preserve the original error when image cleanup also fails', async () => {
      const originalError = new Error('Database creation failed');
      const cleanupError = new Error('Cloudinary cleanup failed');

      mockUploadsService.uploadImage.mockResolvedValue(uploadedImage);
      mockUploadsService.deleteImage.mockRejectedValue(cleanupError);

      vi.spyOn(service, 'createImage').mockRejectedValue(originalError);

      await expect(
        service.createUploadedImage(productId, file, dto),
      ).rejects.toThrow(originalError);

      expect(mockUploadsService.deleteImage).toHaveBeenCalledWith(
        uploadedImage.publicId,
      );
    });
  });

  describe('replaceUploadedImage', () => {
    const productId = 'product-1';
    const imageId = 'image-1';

    const file = {
      originalname: 'replacement.webp',
      mimetype: 'image/webp',
      buffer: Buffer.from('replacement-image'),
    } as Express.Multer.File;

    const dto = {
      altText: 'Updated product image',
      sortOrder: 2,
      isPrimary: true,
    };

    const uploadedImage = {
      imageUrl: 'https://cloudinary.com/replacement.webp',
      publicId: 'products/replacement-123',
    };

    const existingImage = {
      id: imageId,
      productId,
      imageUrl: 'https://cloudinary.com/old.webp',
      publicId: 'products/old-123',
      altText: 'Old image',
      sortOrder: 1,
      isPrimary: false,
    };

    beforeEach(() => {
      mockPrismaService.product.findFirst.mockResolvedValue({
        id: productId,
      });

      mockPrismaService.productImage.findFirst.mockResolvedValue(existingImage);

      mockUploadsService.uploadImage.mockResolvedValue(uploadedImage);

      mockUploadsService.deleteImage.mockResolvedValue(undefined);

      mockPrismaService.$transaction.mockImplementation(async (callback) =>
        callback({
          productImage: {
            updateMany: vi.fn().mockResolvedValue({ count: 1 }),
            update: vi.fn().mockResolvedValue({
              ...existingImage,
              ...dto,
              ...uploadedImage,
              createdAt: new Date(),
            }),
          },
        }),
      );
    });

    it('should replace an uploaded image successfully', async () => {
      const result = await service.replaceUploadedImage(
        productId,
        imageId,
        file,
        dto,
      );

      expect(result).toMatchObject({
        id: imageId,
        imageUrl: uploadedImage.imageUrl,
        publicId: uploadedImage.publicId,
        altText: dto.altText,
      });

      expect(mockUploadsService.uploadImage).toHaveBeenCalledWith(file);

      expect(mockPrismaService.$transaction).toHaveBeenCalledTimes(1);

      expect(mockUploadsService.deleteImage).toHaveBeenCalledWith(
        existingImage.publicId,
      );
    });

    it('should throw when product does not exist', async () => {
      mockPrismaService.product.findFirst.mockResolvedValue(null);

      await expect(
        service.replaceUploadedImage(productId, imageId, file, dto),
      ).rejects.toThrow(NotFoundException);

      expect(mockUploadsService.uploadImage).not.toHaveBeenCalled();
    });

    it('should throw when image does not belong to product', async () => {
      mockPrismaService.productImage.findFirst.mockResolvedValue(null);

      await expect(
        service.replaceUploadedImage(productId, imageId, file, dto),
      ).rejects.toThrow(NotFoundException);

      expect(mockUploadsService.uploadImage).not.toHaveBeenCalled();
    });

    it('should propagate upload failure', async () => {
      mockUploadsService.uploadImage.mockRejectedValue(
        new Error('Cloudinary upload failed'),
      );

      await expect(
        service.replaceUploadedImage(productId, imageId, file, dto),
      ).rejects.toThrow('Cloudinary upload failed');

      expect(mockPrismaService.$transaction).not.toHaveBeenCalled();
    });

    it('should clean up the new image when database replacement fails', async () => {
      mockPrismaService.$transaction.mockRejectedValue(
        new Error('Database update failed'),
      );

      await expect(
        service.replaceUploadedImage(productId, imageId, file, dto),
      ).rejects.toThrow('Database update failed');

      expect(mockUploadsService.deleteImage).toHaveBeenCalledWith(
        uploadedImage.publicId,
      );
    });

    it('should preserve the original error when new image cleanup fails', async () => {
      mockPrismaService.$transaction.mockRejectedValue(
        new Error('Database update failed'),
      );

      mockUploadsService.deleteImage.mockRejectedValue(
        new Error('Cloudinary cleanup failed'),
      );

      await expect(
        service.replaceUploadedImage(productId, imageId, file, dto),
      ).rejects.toThrow('Database update failed');
    });

    it('should not fail when deleting the old image fails after successful replacement', async () => {
      mockUploadsService.deleteImage.mockRejectedValue(
        new Error('Old image cleanup failed'),
      );

      await expect(
        service.replaceUploadedImage(productId, imageId, file, dto),
      ).resolves.toMatchObject({
        id: imageId,
        imageUrl: uploadedImage.imageUrl,
      });
    });

    it('should skip old image cleanup when existing image has no publicId', async () => {
      mockPrismaService.productImage.findFirst.mockResolvedValue({
        ...existingImage,
        publicId: null,
      });

      await expect(
        service.replaceUploadedImage(productId, imageId, file, dto),
      ).resolves.toMatchObject({
        id: imageId,
        imageUrl: uploadedImage.imageUrl,
      });

      expect(mockUploadsService.deleteImage).not.toHaveBeenCalled();
    });

    it('should preserve the original error when new image cleanup rejects with a non-Error value', async () => {
      const databaseError = new Error('Database update failed');

      mockPrismaService.$transaction.mockRejectedValue(databaseError);

      mockUploadsService.deleteImage.mockRejectedValue(
        'Cloudinary cleanup failed',
      );

      await expect(
        service.replaceUploadedImage(productId, imageId, file, dto),
      ).rejects.toBe(databaseError);

      expect(mockUploadsService.deleteImage).toHaveBeenCalledWith(
        uploadedImage.publicId,
      );
    });
  });
});

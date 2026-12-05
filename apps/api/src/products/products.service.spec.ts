import { describe, it, expect, vi, beforeEach } from 'vitest';
import { Test, TestingModule } from '@nestjs/testing';

import { ProductsService } from './products.service.js';
import { PrismaService } from '../database/prisma.service.js';

import { InventoryService } from '../inventory/inventory.service.js';
import { UploadsService } from '../uploads/uploads.service.js';

describe('ProductsService', () => {
  let service: ProductsService;

  const mockPrismaService = {
    product: {
      findMany: vi.fn(),
      count: vi.fn(),
      findFirst: vi.fn(),
      findUnique: vi.fn(),
      update: vi.fn(),
    },
    productVariant: {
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
          useValue: {
            uploadImage: vi.fn(),
            deleteImage: vi.fn(),
          },
        },
      ],
    }).compile();

    service = module.get<ProductsService>(ProductsService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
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

  describe('createVariant', () => {
    const productId = 'product-1';

    const dto = {
      sku: 'IPH17PRO-256-BLK',
      name: '256GB Black',
      price: '1299.00',
      inventory: {
        quantity: 10,
        lowStockThreshold: 5,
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
});

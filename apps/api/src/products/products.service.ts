import {
  ConflictException,
  Injectable,
  NotFoundException,
  BadRequestException,
  Logger,
} from '@nestjs/common';

import { buildCatalogueQuery, type CatalogueRow } from './catalogue-query.js';

import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../database/prisma.service.js';
import { InventoryService } from '../inventory/inventory.service.js';
import { UploadsService } from '../uploads/uploads.service.js';

import { CreateProductDto } from './dto/create-product.dto.js';
import { UpdateProductDto } from './dto/update-product.dto.js';
import { AdminProductQueryDto } from './dto/admin-product-query.dto.js';

import { CreateProductVariantDto } from './dto/create-product-variant.dto.js';
import { UpdateProductVariantDto } from './dto/update-product-variant.dto.js';
import { CreateProductImageDto } from './dto/create-product-image.dto.js';
import { UpdateProductImageDto } from './dto/update-product-image.dto.js';
import { ReplaceProductImageDto } from './dto/replace-product-image.dto.js';
import { ProductQueryDto } from './dto/product-query.dto.js';

@Injectable()
export class ProductsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly inventoryService: InventoryService,
    private readonly uploadsService: UploadsService,
  ) {}

  private readonly logger = new Logger(ProductsService.name);

  async create(dto: CreateProductDto) {
    const existingProduct = await this.prisma.product.findUnique({
      where: { slug: dto.slug },
    });

    if (existingProduct) {
      throw new ConflictException('Product slug already exists');
    }

    const category = await this.prisma.category.findFirst({
      where: {
        id: dto.categoryId,
        isActive: true,
      },
    });

    if (!category) {
      throw new BadRequestException('Category does not exist or is inactive');
    }

    return this.prisma.product.create({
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
  }

  // Get all active products

  async findAll(query: ProductQueryDto) {
    const rows = await this.prisma.$queryRaw<CatalogueRow[]>(
      buildCatalogueQuery(query),
    );

    const total = rows.length > 0 ? Number(rows[0].total) : 0;

    if (rows.length === 0) {
      return {
        items: [],
        meta: {
          total,
          page: query.page,
          limit: query.limit,
          totalPages: 0,
        },
      };
    }

    const productIds = rows.map((row) => row.id);
    const variantIds = rows.flatMap((row) => row.variant_ids);

    const products = await this.prisma.product.findMany({
      where: {
        id: { in: productIds },
      },
      include: {
        category: true,
        images: {
          orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
        },
        variants: {
          where: {
            id: { in: variantIds },
            isActive: true,
          },
          include: {
            inventory: true,
          },
          orderBy: [{ price: 'asc' }, { id: 'asc' }],
        },
        reviews: {
          where: {
            status: 'APPROVED',
          },
          select: {
            rating: true,
          },
        },
      },
    });

    const productsById = new Map(
      products.map((product) => [product.id, product]),
    );

    const items = rows.flatMap((row) => {
      const product = productsById.get(row.id);

      if (!product) {
        return [];
      }

      const ratings = product.reviews.map((review) => review.rating);

      const averageRating =
        ratings.length > 0
          ? ratings.reduce((sum, rating) => sum + rating, 0) / ratings.length
          : null;

      return [
        {
          ...product,
          ratingSummary: {
            average: averageRating,
            count: ratings.length,
          },
        },
      ];
    });

    return {
      items,
      meta: {
        total,
        page: query.page,
        limit: query.limit,
        totalPages: Math.ceil(total / query.limit),
      },
    };
  }

  // Get product by ID

  async findOne(id: string) {
    const product = await this.prisma.product.findFirst({
      where: {
        id,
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
          where: {
            isActive: true,
          },
          include: {
            inventory: true,
          },
          orderBy: [{ price: 'asc' }, { id: 'asc' }],
        },
        reviews: {
          where: {
            status: 'APPROVED',
          },
          select: {
            rating: true,
          },
        },
      },
    });

    if (!product) {
      throw new NotFoundException('Product not found');
    }

    const ratings = product.reviews.map((review) => review.rating);

    const averageRating =
      ratings.length > 0
        ? ratings.reduce((sum, rating) => sum + rating, 0) / ratings.length
        : null;

    const { reviews: _reviews, ...productData } = product;

    return {
      ...productData,
      ratingSummary: {
        average: averageRating,
        count: ratings.length,
      },
    };
  }

  // Get product by slug
  async findBySlug(slug: string) {
    const product = await this.prisma.product.findFirst({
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

    if (!product) {
      throw new NotFoundException('Product not found');
    }

    const ratings = product.reviews.map((review) => review.rating);

    const averageRating =
      ratings.length > 0
        ? ratings.reduce((sum, rating) => sum + rating, 0) / ratings.length
        : null;

    const { reviews: _reviews, ...productData } = product;

    return {
      ...productData,
      ratingSummary: {
        average: averageRating,
        count: ratings.length,
      },
    };
  }

  // Update product
  async update(id: string, dto: UpdateProductDto) {
    const product = await this.prisma.product.findFirst({
      where: {
        id,
        deletedAt: null,
      },
    });

    if (!product) {
      throw new NotFoundException('Product not found');
    }

    if (dto.slug && dto.slug !== product.slug) {
      const existingProduct = await this.prisma.product.findUnique({
        where: { slug: dto.slug },
      });

      if (existingProduct) {
        throw new ConflictException('Product slug already exists');
      }
    }

    if (dto.categoryId) {
      const category = await this.prisma.category.findFirst({
        where: {
          id: dto.categoryId,
          isActive: true,
        },
      });

      if (!category) {
        throw new BadRequestException('Category does not exist or is inactive');
      }
    }

    return this.prisma.product.update({
      where: { id },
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
  }

  // Soft-delete product
  async remove(id: string) {
    const product = await this.prisma.product.findFirst({
      where: {
        id,
        deletedAt: null,
      },
    });

    if (!product) {
      throw new NotFoundException('Product not found');
    }

    return this.prisma.product.update({
      where: { id },
      data: {
        deletedAt: new Date(),
      },
    });
  }

  // Get product by ADMIN
  async findAllForAdmin(query: AdminProductQueryDto) {
    const {
      page,
      limit,
      search,
      status,
      categoryId,
      sortBy = 'createdAt',
      sortOrder = 'desc',
    } = query;

    const where = {
      deletedAt: null,
      ...(status && { status }),
      ...(categoryId && { categoryId }),
      ...(search && {
        OR: [
          { name: { contains: search, mode: 'insensitive' as const } },
          { slug: { contains: search, mode: 'insensitive' as const } },
        ],
      }),
    };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.product.findMany({
        where,
        include: {
          category: true,
          images: {
            orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
          },
          _count: {
            select: {
              variants: true,
              images: true,
            },
          },
        },
        orderBy: {
          [sortBy]: sortOrder,
        },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.product.count({ where }),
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

  async findAllVariants(productId: string) {
    const product = await this.prisma.product.findFirst({
      where: {
        id: productId,
        deletedAt: null,
      },
      select: {
        id: true,
      },
    });

    if (!product) {
      throw new NotFoundException('Product not found');
    }

    return this.prisma.productVariant.findMany({
      where: {
        productId,
      },
      include: {
        inventory: true,
      },
      orderBy: {
        createdAt: 'asc',
      },
    });
  }

  async createVariant(productId: string, dto: CreateProductVariantDto) {
    const product = await this.prisma.product.findFirst({
      where: {
        id: productId,
        deletedAt: null,
      },
    });

    if (!product) {
      throw new NotFoundException('Product not found');
    }

    const existingVariant = await this.prisma.productVariant.findUnique({
      where: {
        sku: dto.sku,
      },
    });

    if (existingVariant) {
      throw new ConflictException('Variant SKU already exists');
    }

    if (
      dto.compareAtPrice !== undefined &&
      Number(dto.compareAtPrice) <= Number(dto.price)
    ) {
      throw new BadRequestException(
        'Compare-at price must be greater than selling price',
      );
    }

    try {
      return await this.prisma.$transaction(async (tx) => {
        return tx.productVariant.create({
          data: {
            productId,
            sku: dto.sku,
            name: dto.name,
            price: dto.price,
            compareAtPrice: dto.compareAtPrice,
            attributes: dto.attributes as Prisma.InputJsonValue,
            ...(dto.inventory && {
              inventory: {
                create: {
                  quantity: dto.inventory.quantity,
                  lowStockThreshold: dto.inventory.lowStockThreshold ?? 5,
                },
              },
            }),
          },
          include: {
            inventory: true,
          },
        });
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException('Variant SKU already exists');
      }

      throw error;
    }
  }

  async updateVariant(
    productId: string,
    variantId: string,
    dto: UpdateProductVariantDto,
  ) {
    const product = await this.prisma.product.findFirst({
      where: { id: productId, deletedAt: null },
      select: { id: true },
    });

    if (!product) {
      throw new NotFoundException('Product not found');
    }

    const variant = await this.prisma.productVariant.findFirst({
      where: { id: variantId, productId },
    });

    if (!variant) {
      throw new NotFoundException('Product variant not found');
    }

    if (dto.sku !== undefined && dto.sku !== variant.sku) {
      const existingVariant = await this.prisma.productVariant.findUnique({
        where: { sku: dto.sku },
      });

      if (existingVariant) {
        throw new ConflictException('Variant SKU already exists');
      }
    }

    const price = dto.price ?? variant.price.toString();
    const compareAtPrice =
      dto.compareAtPrice !== undefined
        ? dto.compareAtPrice
        : variant.compareAtPrice?.toString();

    if (
      compareAtPrice !== undefined &&
      compareAtPrice !== null &&
      Number(compareAtPrice) <= Number(price)
    ) {
      throw new BadRequestException(
        'Compare-at price must be greater than selling price',
      );
    }

    return this.prisma.productVariant.update({
      where: { id: variantId },
      data: {
        ...(dto.sku !== undefined && { sku: dto.sku }),
        ...(dto.name !== undefined && { name: dto.name }),
        ...(dto.price !== undefined && { price: dto.price }),
        ...(dto.compareAtPrice !== undefined && {
          compareAtPrice: dto.compareAtPrice,
        }),
        ...(dto.attributes !== undefined && {
          attributes: dto.attributes as Prisma.InputJsonValue,
        }),
      },
      include: { inventory: true },
    });
  }

  async updateVariantStatus(
    productId: string,
    variantId: string,
    isActive: boolean,
  ) {
    const product = await this.prisma.product.findFirst({
      where: { id: productId, deletedAt: null },
      select: { id: true },
    });

    if (!product) {
      throw new NotFoundException('Product not found');
    }

    const variant = await this.prisma.productVariant.findFirst({
      where: { id: variantId, productId },
      select: { id: true },
    });

    if (!variant) {
      throw new NotFoundException('Product variant not found');
    }

    return this.prisma.productVariant.update({
      where: { id: variantId },
      data: { isActive },
      include: { inventory: true },
    });
  }

  async createImage(
    productId: string,
    dto: CreateProductImageDto,
    publicId?: string,
  ) {
    const product = await this.prisma.product.findFirst({
      where: { id: productId, deletedAt: null },
      select: { id: true },
    });

    if (!product) {
      throw new NotFoundException('Product not found');
    }

    return this.prisma.$transaction(async (tx) => {
      if (dto.isPrimary) {
        await tx.productImage.updateMany({
          where: { productId, isPrimary: true },
          data: { isPrimary: false },
        });
      }

      return tx.productImage.create({
        data: {
          productId,
          imageUrl: dto.imageUrl,
          publicId,
          altText: dto.altText,
          sortOrder: dto.sortOrder ?? 0,
          isPrimary: dto.isPrimary ?? false,
        },
      });
    });
  }

  async createUploadedImage(
    productId: string,
    file: Express.Multer.File,
    dto: Omit<CreateProductImageDto, 'imageUrl'>,
  ) {
    const uploadedImage = await this.uploadsService.uploadImage(file);

    try {
      return await this.createImage(
        productId,
        {
          ...dto,
          imageUrl: uploadedImage.imageUrl,
        },
        uploadedImage.publicId,
      );
    } catch (error) {
      try {
        await this.uploadsService.deleteImage(uploadedImage.publicId);
      } catch (cleanupError) {
        this.logger.error(
          `Failed to clean up uploaded image: ${uploadedImage.publicId}`,
          cleanupError instanceof Error ? cleanupError.stack : undefined,
        );
      }

      throw error;
    }
  }

  async replaceUploadedImage(
    productId: string,
    imageId: string,
    file: Express.Multer.File,
    dto: ReplaceProductImageDto,
  ) {
    const product = await this.prisma.product.findFirst({
      where: { id: productId, deletedAt: null },
      select: { id: true },
    });

    if (!product) {
      throw new NotFoundException('Product not found');
    }

    const existingImage = await this.prisma.productImage.findFirst({
      where: { id: imageId, productId },
    });

    if (!existingImage) {
      throw new NotFoundException('Product image not found');
    }

    const uploadedImage = await this.uploadsService.uploadImage(file);

    let updatedImage: Awaited<ReturnType<typeof this.updateImage>>;

    try {
      updatedImage = await this.prisma.$transaction(async (tx) => {
        if (dto.isPrimary === true) {
          await tx.productImage.updateMany({
            where: {
              productId,
              isPrimary: true,
              id: { not: imageId },
            },
            data: { isPrimary: false },
          });
        }

        return tx.productImage.update({
          where: { id: imageId },
          data: {
            imageUrl: uploadedImage.imageUrl,
            publicId: uploadedImage.publicId,
            ...(dto.altText !== undefined && { altText: dto.altText }),
            ...(dto.sortOrder !== undefined && { sortOrder: dto.sortOrder }),
            ...(dto.isPrimary !== undefined && { isPrimary: dto.isPrimary }),
          },
        });
      });
    } catch (error) {
      try {
        await this.uploadsService.deleteImage(uploadedImage.publicId);
      } catch (cleanupError) {
        this.logger.error(
          `Failed to clean up replacement image: ${uploadedImage.publicId}`,
          cleanupError instanceof Error ? cleanupError.stack : undefined,
        );
      }

      throw error;
    }

    if (existingImage.publicId) {
      try {
        await this.uploadsService.deleteImage(existingImage.publicId);
      } catch (cleanupError) {
        this.logger.error(
          `Replacement succeeded, but old Cloudinary image cleanup failed: ${existingImage.publicId}`,
          cleanupError instanceof Error ? cleanupError.stack : undefined,
        );
      }
    }

    return updatedImage;
  }

  async updateImage(
    productId: string,
    imageId: string,
    dto: UpdateProductImageDto,
  ) {
    const product = await this.prisma.product.findFirst({
      where: { id: productId, deletedAt: null },
      select: { id: true },
    });

    if (!product) {
      throw new NotFoundException('Product not found');
    }

    const image = await this.prisma.productImage.findFirst({
      where: { id: imageId, productId },
    });

    if (!image) {
      throw new NotFoundException('Product image not found');
    }

    return this.prisma.$transaction(async (tx) => {
      if (dto.isPrimary === true) {
        await tx.productImage.updateMany({
          where: {
            productId,
            isPrimary: true,
            id: { not: imageId },
          },
          data: { isPrimary: false },
        });
      }

      return tx.productImage.update({
        where: { id: imageId },
        data: {
          ...(dto.imageUrl !== undefined && { imageUrl: dto.imageUrl }),
          ...(dto.altText !== undefined && { altText: dto.altText }),
          ...(dto.sortOrder !== undefined && { sortOrder: dto.sortOrder }),
          ...(dto.isPrimary !== undefined && { isPrimary: dto.isPrimary }),
        },
      });
    });
  }

  async removeImage(productId: string, imageId: string) {
    const product = await this.prisma.product.findFirst({
      where: { id: productId, deletedAt: null },
      select: { id: true },
    });

    if (!product) {
      throw new NotFoundException('Product not found');
    }

    const image = await this.prisma.productImage.findFirst({
      where: { id: imageId, productId },
    });

    if (!image) {
      throw new NotFoundException('Product image not found');
    }

    await this.prisma.productImage.delete({
      where: { id: imageId },
    });

    if (image.publicId) {
      try {
        await this.uploadsService.deleteImage(image.publicId);
      } catch (error) {
        this.logger.error(
          `Product image deleted from database, but Cloudinary cleanup failed: ${image.publicId}`,
          error instanceof Error ? error.stack : undefined,
        );
      }
    }

    return { message: 'Product image deleted successfully' };
  }

  async restoreArchivedProduct(productId: string) {
    const product = await this.prisma.product.findFirst({
      where: {
        id: productId,
        status: 'ARCHIVED',
        deletedAt: null,
      },
    });

    if (!product) {
      throw new NotFoundException('Archived product not found');
    }

    return this.prisma.product.update({
      where: { id: productId },
      data: {
        status: 'DRAFT',
      },
    });
  }

  async restoreProduct(productId: string) {
    const product = await this.prisma.product.findFirst({
      where: {
        id: productId,
        deletedAt: { not: null },
      },
    });

    if (!product) {
      throw new NotFoundException('Deleted product not found');
    }

    return this.prisma.product.update({
      where: { id: productId },
      data: { deletedAt: null },
    });
  }

  async archiveProduct(productId: string) {
    const product = await this.prisma.product.findFirst({
      where: {
        id: productId,
        deletedAt: null,
      },
    });

    if (!product) {
      throw new NotFoundException('Product not found');
    }

    if (product.status === 'ARCHIVED') {
      throw new BadRequestException('Product is already archived');
    }

    return this.prisma.product.update({
      where: { id: productId },
      data: {
        status: 'ARCHIVED',
      },
    });
  }
}

import {
  ConflictException,
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';

import { PrismaService } from '../database/prisma.service.js';

import { CreateProductDto } from './dto/create-product.dto.js';
import { UpdateProductDto } from './dto/update-product.dto.js';
import { AdminProductQueryDto } from './dto/admin-product-query.dto.js';

@Injectable()
export class ProductsService {
  constructor(private readonly prisma: PrismaService) {}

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
  async findAll() {
    return this.prisma.product.findMany({
      where: {
        status: 'ACTIVE',
        deletedAt: null,
        category: {
          isActive: true,
        },
      },
      include: {
        category: true,
      },
      orderBy: {
        createdAt: 'desc',
      },
    });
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
      },
    });

    if (!product) {
      throw new NotFoundException('Product not found');
    }

    return product;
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
      },
    });

    if (!product) {
      throw new NotFoundException('Product not found');
    }

    return product;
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
}

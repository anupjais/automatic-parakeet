import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../database/prisma.service.js';
import { InventoryMovementService } from './inventory-movement.service.js';

import { InventoryMovementType } from '../generated/prisma/enums.js';

import {
  GetAdminInventoryQueryDto,
  InventoryStockStatus,
} from './dto/get-admin-inventory-query.dto.js';
import {
  AdjustInventoryDto,
  InventoryAdjustmentType,
} from './dto/adjust-inventory.dto.js';
@Injectable()
export class InventoryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly inventoryMovementService: InventoryMovementService,
  ) {}

  // Validate inventory quantity
  private validateQuantity(quantity: number): void {
    if (!Number.isSafeInteger(quantity) || quantity <= 0) {
      throw new BadRequestException('Quantity must be a positive integer');
    }
  }

  // Get available stock for a product variant
  async getAvailability(variantId: string) {
    const inventory = await this.prisma.inventory.findUnique({
      where: { variantId },
      select: {
        variantId: true,
        quantity: true,
        reservedQuantity: true,
        lowStockThreshold: true,
      },
    });

    if (!inventory) {
      throw new NotFoundException('Inventory not found');
    }

    return {
      ...inventory,
      availableQuantity: inventory.quantity - inventory.reservedQuantity,
      isLowStock:
        inventory.quantity - inventory.reservedQuantity <=
        inventory.lowStockThreshold,
    };
  }

  async getAdminInventory(query: GetAdminInventoryQueryDto) {
    const { page, limit, search, stockStatus, isActive } = query;

    const conditions: Prisma.Sql[] = [];

    if (isActive !== undefined) {
      conditions.push(Prisma.sql`v.is_active = ${isActive}`);
    }

    if (search) {
      const searchTerm = `%${search}%`;

      conditions.push(
        Prisma.sql`(
        v.sku ILIKE ${searchTerm}
        OR v.name ILIKE ${searchTerm}
        OR p.name ILIKE ${searchTerm}
    )`,
      );
    }

    switch (stockStatus) {
      case InventoryStockStatus.OUT_OF_STOCK:
        conditions.push(Prisma.sql`(i.quantity - i.reserved_quantity) <= 0`);
        break;

      case InventoryStockStatus.LOW_STOCK:
        conditions.push(Prisma.sql`(
          (i.quantity - i.reserved_quantity) > 0
          AND (i.quantity - i.reserved_quantity) <= i.low_stock_threshold
        )`);
        break;

      case InventoryStockStatus.IN_STOCK:
        conditions.push(
          Prisma.sql`(i.quantity - i.reserved_quantity) > i.low_stock_threshold`,
        );
        break;
    }

    const whereClause =
      conditions.length > 0
        ? Prisma.sql`WHERE ${Prisma.join(conditions, ' AND ')}`
        : Prisma.empty;

    const offset = (page - 1) * limit;

    type AdminInventoryRow = {
      id: string;
      variantId: string;
      quantity: number;
      reservedQuantity: number;
      lowStockThreshold: number;
      createdAt: Date;
      updatedAt: Date;
      productId: string;
      sku: string;
      variantName: string;
      price: string;
      compareAtPrice: string | null;
      attributes: unknown;
      isActive: boolean;
      variantCreatedAt: Date;
      variantUpdatedAt: Date;
      product_id: string;
      productName: string;
      productSlug: string;
      productStatus: string;
    };

    const [inventories, countResult] = await Promise.all([
      this.prisma.$queryRaw<AdminInventoryRow[]>(Prisma.sql`
        SELECT
          i.id,
          i.variant_id AS "variantId",
          i.quantity,
          i.reserved_quantity AS "reservedQuantity",
          i.low_stock_threshold AS "lowStockThreshold",
          i.created_at AS "createdAt",
          i.updated_at AS "updatedAt",
          v.product_id AS "productId",
          v.sku,
          v.name AS "variantName",
          v.price::text AS "price",
          v.compare_at_price::text AS "compareAtPrice",
          v.attributes,
          v.is_active AS "isActive",
          v.created_at AS "variantCreatedAt",
          v.updated_at AS "variantUpdatedAt",
          p.id AS "product_id",
          p.name AS "productName",
          p.slug AS "productSlug",
          p.status AS "productStatus"
        FROM inventory i
        INNER JOIN product_variants v ON v.id = i.variant_id
        INNER JOIN products p ON p.id = v.product_id
        ${whereClause}
        ORDER BY i.updated_at DESC, i.id ASC
        LIMIT ${limit}
        OFFSET ${offset}
      `),

      this.prisma.$queryRaw<{ total: number }[]>(Prisma.sql`
        SELECT COUNT(*)::int AS total
        FROM inventory i
        INNER JOIN product_variants v ON v.id = i.variant_id
        INNER JOIN products p ON p.id = v.product_id
        ${whereClause}
      `),
    ]);

    const data = inventories.map((row) => {
      const availableQuantity = row.quantity - row.reservedQuantity;

      let status: InventoryStockStatus;

      if (availableQuantity <= 0) {
        status = InventoryStockStatus.OUT_OF_STOCK;
      } else if (availableQuantity <= row.lowStockThreshold) {
        status = InventoryStockStatus.LOW_STOCK;
      } else {
        status = InventoryStockStatus.IN_STOCK;
      }

      return {
        id: row.id,
        variantId: row.variantId,
        quantity: row.quantity,
        reservedQuantity: row.reservedQuantity,
        lowStockThreshold: row.lowStockThreshold,
        createdAt: row.createdAt,
        updatedAt: row.updatedAt,
        availableQuantity,
        status,
        variant: {
          id: row.variantId,
          productId: row.productId,
          sku: row.sku,
          name: row.variantName,
          price: row.price,
          compareAtPrice: row.compareAtPrice,
          attributes: row.attributes,
          isActive: row.isActive,
          createdAt: row.variantCreatedAt,
          updatedAt: row.variantUpdatedAt,
          product: {
            id: row.product_id,
            name: row.productName,
            slug: row.productSlug,
            status: row.productStatus,
          },
        },
      };
    });

    const total = countResult[0]?.total ?? 0;

    return {
      data,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async getAdminInventorySummary() {
    const inventories = await this.prisma.inventory.findMany({
      select: {
        quantity: true,
        reservedQuantity: true,
        lowStockThreshold: true,
      },
    });

    return inventories.reduce(
      (summary, inventory) => {
        const availableQuantity =
          inventory.quantity - inventory.reservedQuantity;

        summary.totalVariants += 1;
        summary.totalPhysicalStock += inventory.quantity;
        summary.totalReservedStock += inventory.reservedQuantity;
        summary.totalAvailableStock += availableQuantity;

        if (availableQuantity <= 0) {
          summary.outOfStockVariants += 1;
        } else if (availableQuantity <= inventory.lowStockThreshold) {
          summary.lowStockVariants += 1;
        }

        return summary;
      },
      {
        totalVariants: 0,
        totalPhysicalStock: 0,
        totalReservedStock: 0,
        totalAvailableStock: 0,
        lowStockVariants: 0,
        outOfStockVariants: 0,
      },
    );
  }

  // Reserve stock atomically and record inventory movement
  async reserveStock(
    tx: Prisma.TransactionClient,
    variantId: string,
    quantity: number,
  ): Promise<void> {
    this.validateQuantity(quantity);

    const updatedInventory = await tx.$queryRaw<
      { quantity: number; reserved_quantity: number }[]
    >`
    UPDATE "inventory"
    SET
      "reserved_quantity" = "reserved_quantity" + ${quantity},
      "updated_at" = NOW()
    WHERE
      "variant_id" = ${variantId}::uuid
      AND "quantity" - "reserved_quantity" >= ${quantity}
    RETURNING "quantity", "reserved_quantity"
  `;

    const inventory = updatedInventory[0];

    if (!inventory) {
      throw new BadRequestException(
        'Insufficient stock for this product variant',
      );
    }

    await this.inventoryMovementService.recordMovement(tx, {
      variantId,
      type: InventoryMovementType.RESERVATION,
      quantityChanged: 0,
      previousQuantity: inventory.quantity,
      newQuantity: inventory.quantity,
      previousReserved: inventory.reserved_quantity - quantity,
      newReserved: inventory.reserved_quantity,
      reason: 'Stock reserved for order',
    });
  }

  // Release reserved stock and record inventory movement
  async releaseReservedStock(
    tx: Prisma.TransactionClient,
    variantId: string,
    quantity: number,
  ): Promise<void> {
    this.validateQuantity(quantity);

    const updatedInventory = await tx.$queryRaw<
      { quantity: number; reserved_quantity: number }[]
    >`
    UPDATE "inventory"
    SET
      "reserved_quantity" = "reserved_quantity" - ${quantity},
      "updated_at" = NOW()
    WHERE
      "variant_id" = ${variantId}::uuid
      AND "reserved_quantity" >= ${quantity}
    RETURNING "quantity", "reserved_quantity"
  `;

    const inventory = updatedInventory[0];

    if (!inventory) {
      throw new BadRequestException('Unable to release reserved inventory');
    }

    await this.inventoryMovementService.recordMovement(tx, {
      variantId,
      type: InventoryMovementType.RELEASE,
      quantityChanged: 0,
      previousQuantity: inventory.quantity,
      newQuantity: inventory.quantity,
      previousReserved: inventory.reserved_quantity + quantity,
      newReserved: inventory.reserved_quantity,
      reason: 'Reserved stock released',
    });
  }

  // Deduct reserved stock on shipment and record inventory movement
  async deductReservedStock(
    tx: Prisma.TransactionClient,
    variantId: string,
    quantity: number,
  ): Promise<void> {
    this.validateQuantity(quantity);

    const updatedInventory = await tx.$queryRaw<
      { quantity: number; reserved_quantity: number }[]
    >`
    UPDATE "inventory"
    SET
      "quantity" = "quantity" - ${quantity},
      "reserved_quantity" = "reserved_quantity" - ${quantity},
      "updated_at" = NOW()
    WHERE
      "variant_id" = ${variantId}::uuid
      AND "quantity" >= ${quantity}
      AND "reserved_quantity" >= ${quantity}
    RETURNING "quantity", "reserved_quantity"
  `;

    const inventory = updatedInventory[0];

    if (!inventory) {
      throw new BadRequestException('Unable to deduct reserved inventory');
    }

    await this.inventoryMovementService.recordMovement(tx, {
      variantId,
      type: InventoryMovementType.SHIPMENT,
      quantityChanged: -quantity,
      previousQuantity: inventory.quantity + quantity,
      newQuantity: inventory.quantity,
      previousReserved: inventory.reserved_quantity + quantity,
      newReserved: inventory.reserved_quantity,
      reason: 'Stock deducted after shipment',
    });
  }

  // Restore physical stock for eligible returns and record movement
  async restoreStock(
    tx: Prisma.TransactionClient,
    variantId: string,
    quantity: number,
  ): Promise<void> {
    this.validateQuantity(quantity);

    const updatedInventory = await tx.$queryRaw<
      { quantity: number; reserved_quantity: number }[]
    >`
    UPDATE "inventory"
    SET
      "quantity" = "quantity" + ${quantity},
      "updated_at" = NOW()
    WHERE
      "variant_id" = ${variantId}::uuid
    RETURNING "quantity", "reserved_quantity"
  `;

    const inventory = updatedInventory[0];

    if (!inventory) {
      throw new NotFoundException('Inventory not found');
    }

    await this.inventoryMovementService.recordMovement(tx, {
      variantId,
      type: InventoryMovementType.RETURN,
      quantityChanged: quantity,
      previousQuantity: inventory.quantity - quantity,
      newQuantity: inventory.quantity,
      previousReserved: inventory.reserved_quantity,
      newReserved: inventory.reserved_quantity,
      reason: 'Stock restored after eligible return',
    });
  }

  async adjustStock(
    variantId: string,
    actorId: string,
    dto: AdjustInventoryDto,
  ): Promise<void> {
    await this.prisma.$transaction((tx) =>
      this.adjustStockInTransaction(tx, variantId, actorId, dto),
    );
  }

  private async adjustStockInTransaction(
    tx: Prisma.TransactionClient,
    variantId: string,
    actorId: string,
    dto: AdjustInventoryDto,
  ): Promise<void> {
    this.validateQuantity(dto.quantity);

    const updatedInventory =
      dto.type === InventoryAdjustmentType.ADD
        ? await tx.$queryRaw<{ quantity: number; reserved_quantity: number }[]>`
          UPDATE "inventory"
          SET
            "quantity" = "quantity" + ${dto.quantity},
            "updated_at" = NOW()
          WHERE "variant_id" = ${variantId}::uuid
          RETURNING "quantity", "reserved_quantity"
        `
        : await tx.$queryRaw<{ quantity: number; reserved_quantity: number }[]>`
          UPDATE "inventory"
          SET
            "quantity" = "quantity" - ${dto.quantity},
            "updated_at" = NOW()
          WHERE
            "variant_id" = ${variantId}::uuid
            AND "quantity" - ${dto.quantity} >= "reserved_quantity"
          RETURNING "quantity", "reserved_quantity"
        `;

    const inventory = updatedInventory[0];

    if (!inventory) {
      throw new BadRequestException(
        dto.type === InventoryAdjustmentType.REMOVE
          ? 'Cannot remove stock below the reserved quantity'
          : 'Inventory not found',
      );
    }

    await this.inventoryMovementService.recordMovement(tx, {
      variantId,
      actorId,
      type:
        dto.type === InventoryAdjustmentType.ADD
          ? InventoryMovementType.RESTOCK
          : InventoryMovementType.ADJUSTMENT,
      quantityChanged:
        dto.type === InventoryAdjustmentType.ADD ? dto.quantity : -dto.quantity,
      previousQuantity:
        dto.type === InventoryAdjustmentType.ADD
          ? inventory.quantity - dto.quantity
          : inventory.quantity + dto.quantity,
      newQuantity: inventory.quantity,
      previousReserved: inventory.reserved_quantity,
      newReserved: inventory.reserved_quantity,
      reason: dto.reason,
    });
  }
}

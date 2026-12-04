import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import type { Prisma } from '../generated/prisma/client.js';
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

    const where: Prisma.InventoryWhereInput = {
      ...(isActive !== undefined && {
        variant: { isActive },
      }),
      ...(search && {
        variant: {
          ...(isActive !== undefined && { isActive }),
          OR: [
            {
              sku: {
                contains: search,
                mode: 'insensitive',
              },
            },
            {
              name: {
                contains: search,
                mode: 'insensitive',
              },
            },
            {
              product: {
                name: {
                  contains: search,
                  mode: 'insensitive',
                },
              },
            },
          ],
        },
      }),
    };

    const inventories = await this.prisma.inventory.findMany({
      where,
      include: {
        variant: {
          include: {
            product: {
              select: {
                id: true,
                name: true,
                slug: true,
                status: true,
              },
            },
          },
        },
      },
      orderBy: { updatedAt: 'desc' },
    });

    const filteredInventories = inventories
      .map((inventory) => {
        const availableQuantity =
          inventory.quantity - inventory.reservedQuantity;

        let status: InventoryStockStatus;

        if (availableQuantity <= 0) {
          status = InventoryStockStatus.OUT_OF_STOCK;
        } else if (availableQuantity <= inventory.lowStockThreshold) {
          status = InventoryStockStatus.LOW_STOCK;
        } else {
          status = InventoryStockStatus.IN_STOCK;
        }

        return {
          ...inventory,
          availableQuantity,
          status,
        };
      })
      .filter((inventory) => !stockStatus || inventory.status === stockStatus);

    const total = filteredInventories.length;
    const skip = (page - 1) * limit;

    return {
      data: filteredInventories.slice(skip, skip + limit),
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

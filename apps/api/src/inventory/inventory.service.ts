import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { PrismaService } from '../database/prisma.service.js';
import type { Prisma } from '../generated/prisma/client.js';

@Injectable()
export class InventoryService {
  constructor(private readonly prisma: PrismaService) {}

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

  // Reserve stock atomically
  async reserveStock(
    tx: Prisma.TransactionClient,
    variantId: string,
    quantity: number,
  ): Promise<void> {
    this.validateQuantity(quantity);

    const affectedRows = await tx.$executeRaw`
      UPDATE "inventory"
      SET
        "reserved_quantity" = "reserved_quantity" + ${quantity},
        "updated_at" = NOW()
      WHERE
        "variant_id" = ${variantId}::uuid
        AND "quantity" - "reserved_quantity" >= ${quantity}
    `;

    if (affectedRows === 0) {
      throw new BadRequestException(
        'Insufficient stock for this product variant',
      );
    }
  }

  // Release reserved stock
  async releaseReservedStock(
    tx: Prisma.TransactionClient,
    variantId: string,
    quantity: number,
  ): Promise<void> {
    this.validateQuantity(quantity);

    const result = await tx.inventory.updateMany({
      where: {
        variantId,
        reservedQuantity: {
          gte: quantity,
        },
      },
      data: {
        reservedQuantity: {
          decrement: quantity,
        },
      },
    });

    if (result.count === 0) {
      throw new BadRequestException('Unable to release reserved inventory');
    }
  }

  // Deduct stock when an order is shipped
  async deductReservedStock(
    tx: Prisma.TransactionClient,
    variantId: string,
    quantity: number,
  ): Promise<void> {
    this.validateQuantity(quantity);

    const result = await tx.inventory.updateMany({
      where: {
        variantId,
        quantity: {
          gte: quantity,
        },
        reservedQuantity: {
          gte: quantity,
        },
      },
      data: {
        quantity: {
          decrement: quantity,
        },
        reservedQuantity: {
          decrement: quantity,
        },
      },
    });

    if (result.count === 0) {
      throw new BadRequestException('Unable to deduct reserved inventory');
    }
  }

  // Restore physical stock for eligible returns
  async restoreStock(
    tx: Prisma.TransactionClient,
    variantId: string,
    quantity: number,
  ): Promise<void> {
    this.validateQuantity(quantity);

    const result = await tx.inventory.updateMany({
      where: { variantId },
      data: {
        quantity: {
          increment: quantity,
        },
      },
    });

    if (result.count === 0) {
      throw new NotFoundException('Inventory not found');
    }
  }
}

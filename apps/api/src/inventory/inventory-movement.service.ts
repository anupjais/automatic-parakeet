import { Injectable } from '@nestjs/common';

import { PrismaService } from '../database/prisma.service.js';
import type { Prisma } from '../generated/prisma/client.js';
import { InventoryMovementType } from '../generated/prisma/enums.js';

interface RecordMovementDto {
  variantId: string;
  actorId?: string;
  type: InventoryMovementType;
  quantityChanged: number;
  previousQuantity: number;
  newQuantity: number;
  previousReserved: number;
  newReserved: number;
  reason?: string;
}

@Injectable()
export class InventoryMovementService {
  constructor(private readonly prisma: PrismaService) {}

  async recordMovement(
    tx: Prisma.TransactionClient,
    dto: RecordMovementDto,
  ): Promise<void> {
    await tx.inventoryMovement.create({
      data: {
        variantId: dto.variantId,
        actorId: dto.actorId,
        type: dto.type,
        quantityChanged: dto.quantityChanged,
        previousQuantity: dto.previousQuantity,
        newQuantity: dto.newQuantity,
        previousReserved: dto.previousReserved,
        newReserved: dto.newReserved,
        reason: dto.reason,
      },
    });
  }
}

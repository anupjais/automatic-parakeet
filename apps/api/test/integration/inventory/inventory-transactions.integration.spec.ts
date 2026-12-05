import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import { randomUUID } from 'node:crypto';
import { BadRequestException } from '@nestjs/common';

import { PrismaService } from '../../../src/database/prisma.service.js';
import { InventoryService } from '../../../src/inventory/inventory.service.js';
import { InventoryMovementService } from '../../../src/inventory/inventory-movement.service.js';
import { InventoryAdjustmentType } from '../../../src/inventory/dto/adjust-inventory.dto.js';
import { InventoryMovementType } from '../../../src/generated/prisma/enums.js';
import {
  createTestDatabase,
  closeTestDatabase,
} from '../../helpers/database.js';

describe('Inventory transactions integration', () => {
  let prisma: PrismaService;
  let inventoryService: InventoryService;
  let movementService: InventoryMovementService;

  let categoryId: string;
  let productId: string;
  let variantId: string;
  let actorId: string;

  const initialQuantity = 20;

  beforeAll(async () => {
    prisma = await createTestDatabase();

    movementService = new InventoryMovementService();
    inventoryService = new InventoryService(prisma, movementService);
  });

  beforeEach(async () => {
    const suffix = randomUUID();

    const category = await prisma.category.create({
      data: {
        name: `Integration Category ${suffix}`,
        slug: `integration-category-${suffix}`,
      },
    });

    categoryId = category.id;

    const product = await prisma.product.create({
      data: {
        name: `Integration Product ${suffix}`,
        slug: `integration-product-${suffix}`,
        categoryId,
      },
    });

    productId = product.id;

    const variant = await prisma.productVariant.create({
      data: {
        productId,
        sku: `TEST-${suffix}`,
        name: 'Integration Variant',
        price: '100.00',
      },
    });

    variantId = variant.id;

    const actor = await prisma.user.create({
      data: {
        name: 'Integration Test Admin',
        email: `inventory-${suffix}@example.test`,
        passwordHash: 'integration-test-hash',
      },
    });

    actorId = actor.id;

    await prisma.inventory.create({
      data: {
        variantId,
        quantity: initialQuantity,
        reservedQuantity: 0,
        lowStockThreshold: 5,
      },
    });
  });

  afterEach(async () => {
    if (!variantId) return;

    await prisma.inventoryMovement.deleteMany({
      where: { variantId },
    });

    await prisma.inventory.deleteMany({
      where: { variantId },
    });

    await prisma.productVariant.deleteMany({
      where: { id: variantId },
    });

    await prisma.product.deleteMany({
      where: { id: productId },
    });

    await prisma.category.deleteMany({
      where: { id: categoryId },
    });

    await prisma.user.deleteMany({
      where: { id: actorId },
    });

    variantId = '';
    productId = '';
    categoryId = '';
    actorId = '';
  });

  afterAll(async () => {
    await closeTestDatabase(prisma);
  });

  async function getInventory() {
    const inventory = await prisma.inventory.findUniqueOrThrow({
      where: { variantId },
    });

    return {
      quantity: inventory.quantity,
      reservedQuantity: inventory.reservedQuantity,
    };
  }

  it('should increase physical stock when adding inventory', async () => {
    await inventoryService.adjustStock(variantId, actorId, {
      type: InventoryAdjustmentType.ADD,
      quantity: 10,
      reason: 'Integration test restock',
    });

    expect(await getInventory()).toEqual({
      quantity: 30,
      reservedQuantity: 0,
    });

    const movement = await prisma.inventoryMovement.findFirstOrThrow({
      where: { variantId },
    });

    expect(movement.type).toBe(InventoryMovementType.RESTOCK);
    expect(movement.quantityChanged).toBe(10);
    expect(movement.previousQuantity).toBe(20);
    expect(movement.newQuantity).toBe(30);
    expect(movement.reason).toBe('Integration test restock');
  });

  it('should decrease physical stock when removing inventory', async () => {
    await inventoryService.adjustStock(variantId, actorId, {
      type: InventoryAdjustmentType.REMOVE,
      quantity: 5,
      reason: 'Damaged inventory',
    });

    expect(await getInventory()).toEqual({
      quantity: 15,
      reservedQuantity: 0,
    });

    const movement = await prisma.inventoryMovement.findFirstOrThrow({
      where: { variantId },
    });

    expect(movement.type).toBe(InventoryMovementType.ADJUSTMENT);
    expect(movement.quantityChanged).toBe(-5);
    expect(movement.previousQuantity).toBe(20);
    expect(movement.newQuantity).toBe(15);
  });

  it('should not remove stock below the reserved quantity', async () => {
    await prisma.inventory.update({
      where: { variantId },
      data: { reservedQuantity: 8 },
    });

    await expect(
      inventoryService.adjustStock(variantId, actorId, {
        type: InventoryAdjustmentType.REMOVE,
        quantity: 13,
        reason: 'Reserved stock protection test',
      }),
    ).rejects.toThrow(BadRequestException);

    expect(await getInventory()).toEqual({
      quantity: 20,
      reservedQuantity: 8,
    });

    expect(await prisma.inventoryMovement.count({ where: { variantId } })).toBe(
      0,
    );
  });

  it('should reserve stock and record a reservation movement', async () => {
    await prisma.$transaction((tx) =>
      inventoryService.reserveStock(tx, variantId, 5),
    );

    expect(await getInventory()).toEqual({
      quantity: 20,
      reservedQuantity: 5,
    });

    const movement = await prisma.inventoryMovement.findFirstOrThrow({
      where: { variantId },
    });

    expect(movement.type).toBe(InventoryMovementType.RESERVATION);
    expect(movement.previousReserved).toBe(0);
    expect(movement.newReserved).toBe(5);
  });

  it('should reject reservation when available stock is insufficient', async () => {
    await expect(
      prisma.$transaction((tx) =>
        inventoryService.reserveStock(tx, variantId, 21),
      ),
    ).rejects.toThrow(BadRequestException);

    expect(await getInventory()).toEqual({
      quantity: 20,
      reservedQuantity: 0,
    });
  });

  it('should release reserved stock and record a release movement', async () => {
    await prisma.inventory.update({
      where: { variantId },
      data: { reservedQuantity: 5 },
    });

    await prisma.$transaction((tx) =>
      inventoryService.releaseReservedStock(tx, variantId, 3),
    );

    expect(await getInventory()).toEqual({
      quantity: 20,
      reservedQuantity: 2,
    });

    const movement = await prisma.inventoryMovement.findFirstOrThrow({
      where: { variantId },
    });

    expect(movement.type).toBe(InventoryMovementType.RELEASE);
    expect(movement.previousReserved).toBe(5);
    expect(movement.newReserved).toBe(2);
  });

  it('should deduct reserved stock after shipment', async () => {
    await prisma.inventory.update({
      where: { variantId },
      data: { reservedQuantity: 5 },
    });

    await prisma.$transaction((tx) =>
      inventoryService.deductReservedStock(tx, variantId, 3),
    );

    expect(await getInventory()).toEqual({
      quantity: 17,
      reservedQuantity: 2,
    });

    const movement = await prisma.inventoryMovement.findFirstOrThrow({
      where: { variantId },
    });

    expect(movement.type).toBe(InventoryMovementType.SHIPMENT);
    expect(movement.quantityChanged).toBe(-3);
  });

  it('should restore physical stock after an eligible return', async () => {
    await prisma.$transaction((tx) =>
      inventoryService.restoreStock(tx, variantId, 4),
    );

    expect(await getInventory()).toEqual({
      quantity: 24,
      reservedQuantity: 0,
    });

    const movement = await prisma.inventoryMovement.findFirstOrThrow({
      where: { variantId },
    });

    expect(movement.type).toBe(InventoryMovementType.RETURN);
    expect(movement.quantityChanged).toBe(4);
  });

  it('should roll back inventory changes when movement recording fails', async () => {
    const failingMovementService = {
      recordMovement: vi
        .fn()
        .mockRejectedValue(new Error('Simulated movement recording failure')),
    } as unknown as InventoryMovementService;

    const failingInventoryService = new InventoryService(
      prisma,
      failingMovementService,
    );

    await expect(
      failingInventoryService.adjustStock(variantId, actorId, {
        type: InventoryAdjustmentType.ADD,
        quantity: 10,
        reason: 'Rollback verification',
      }),
    ).rejects.toThrow('Simulated movement recording failure');

    expect(await getInventory()).toEqual({
      quantity: 20,
      reservedQuantity: 0,
    });

    expect(await prisma.inventoryMovement.count({ where: { variantId } })).toBe(
      0,
    );
  });

  it('should reject adjustments for a missing inventory record', async () => {
    const missingVariantId = randomUUID();

    await expect(
      inventoryService.adjustStock(missingVariantId, actorId, {
        type: InventoryAdjustmentType.ADD,
        quantity: 5,
        reason: 'Missing inventory test',
      }),
    ).rejects.toThrow(BadRequestException);
  });
});

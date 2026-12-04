import { BadRequestException, NotFoundException } from '@nestjs/common';

import { InventoryService } from './inventory.service.js';
import { PrismaService } from '../database/prisma.service.js';
import { InventoryMovementService } from './inventory-movement.service.js';

import {
  GetAdminInventoryQueryDto,
  InventoryStockStatus,
} from './dto/get-admin-inventory-query.dto.js';
import { InventoryAdjustmentType } from './dto/adjust-inventory.dto.js';

describe('InventoryService', () => {
  let service: InventoryService;

  const variantId = 'variant-uuid-123';

  const inventory = {
    variantId,
    quantity: 10,
    reservedQuantity: 2,
    lowStockThreshold: 5,
  };

  const adminInventory = {
    ...inventory,
    id: 'inventory-uuid-123',
    updatedAt: new Date(),
    variant: {
      id: variantId,
      sku: 'SKU-001',
      name: 'Black - Standard',
      price: '999.00',
      attributes: {},
      isActive: true,
      product: {
        id: 'product-uuid-123',
        name: 'Premium Hardware',
        slug: 'premium-hardware',
        status: 'ACTIVE',
      },
    },
  };

  const txMock = {
    $executeRaw: vi.fn(),
    inventory: {
      updateMany: vi.fn(),
    },
    $queryRaw: vi.fn(),
    inventoryMovement: {
      create: vi.fn(),
    },
  };

  const inventoryMovementMock = {
    recordMovement: vi.fn().mockResolvedValue(undefined),
  };

  const prismaMock = {
    $transaction: vi.fn((callback) => callback(txMock)),
    inventory: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
    },
  };

  beforeEach(() => {
    vi.clearAllMocks();

    inventoryMovementMock.recordMovement.mockResolvedValue(undefined);

    service = new InventoryService(
      prismaMock as unknown as PrismaService,
      inventoryMovementMock as unknown as InventoryMovementService,
    );
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  // Get inventory availability

  it('should return available stock', async () => {
    prismaMock.inventory.findUnique.mockResolvedValue(inventory);

    const result = await service.getAvailability(variantId);

    expect(result).toEqual({
      ...inventory,
      availableQuantity: 8,
      isLowStock: false,
    });
  });

  it('should identify low stock', async () => {
    prismaMock.inventory.findUnique.mockResolvedValue({
      ...inventory,
      quantity: 6,
      reservedQuantity: 2,
    });

    const result = await service.getAvailability(variantId);

    expect(result.availableQuantity).toBe(4);
    expect(result.isLowStock).toBe(true);
  });

  it('should reject retrieval of nonexistent inventory', async () => {
    prismaMock.inventory.findUnique.mockResolvedValue(null);

    await expect(service.getAvailability(variantId)).rejects.toThrow(
      NotFoundException,
    );
  });

  it('should add stock and record an admin adjustment', async () => {
    txMock.$queryRaw.mockResolvedValue([
      { quantity: 15, reserved_quantity: 2 },
    ]);

    await expect(
      service.adjustStock(variantId, 'admin-uuid-123', {
        type: InventoryAdjustmentType.ADD,
        quantity: 5,
        reason: 'New stock received',
      }),
    ).resolves.toBeUndefined();

    expect(inventoryMovementMock.recordMovement).toHaveBeenCalledWith(
      txMock,
      expect.objectContaining({
        variantId,
        actorId: 'admin-uuid-123',
        type: 'RESTOCK',
        quantityChanged: 5,
        previousQuantity: 10,
        newQuantity: 15,
        previousReserved: 2,
        newReserved: 2,
        reason: 'New stock received',
      }),
    );
  });

  // Admin inventory listing

  describe('getAdminInventory', () => {
    it('should return paginated inventory records', async () => {
      prismaMock.inventory.findMany.mockResolvedValue([adminInventory]);

      const query: GetAdminInventoryQueryDto = {
        page: 1,
        limit: 20,
      };

      const result = await service.getAdminInventory(query);

      expect(result.data).toHaveLength(1);
      expect(result.data[0]).toMatchObject({
        variantId,
        availableQuantity: 8,
        status: InventoryStockStatus.IN_STOCK,
      });

      expect(result.pagination).toEqual({
        page: 1,
        limit: 20,
        total: 1,
        totalPages: 1,
      });
    });

    it('should filter low-stock inventory', async () => {
      prismaMock.inventory.findMany.mockResolvedValue([
        {
          ...adminInventory,
          quantity: 6,
          reservedQuantity: 2,
        },
      ]);

      const result = await service.getAdminInventory({
        page: 1,
        limit: 20,
        stockStatus: InventoryStockStatus.LOW_STOCK,
      });

      expect(result.data).toHaveLength(1);
      expect(result.data[0].status).toBe(InventoryStockStatus.LOW_STOCK);
    });

    it('should filter out-of-stock inventory', async () => {
      prismaMock.inventory.findMany.mockResolvedValue([
        {
          ...adminInventory,
          quantity: 5,
          reservedQuantity: 5,
        },
      ]);

      const result = await service.getAdminInventory({
        page: 1,
        limit: 20,
        stockStatus: InventoryStockStatus.OUT_OF_STOCK,
      });

      expect(result.data).toHaveLength(1);
      expect(result.data[0].availableQuantity).toBe(0);
    });

    it('should apply pagination', async () => {
      prismaMock.inventory.findMany.mockResolvedValue([
        adminInventory,
        { ...adminInventory, variantId: 'variant-2' },
        { ...adminInventory, variantId: 'variant-3' },
      ]);

      const result = await service.getAdminInventory({
        page: 2,
        limit: 2,
      });

      expect(result.data).toHaveLength(1);
      expect(result.pagination).toEqual({
        page: 2,
        limit: 2,
        total: 3,
        totalPages: 2,
      });
    });

    it('should return an empty result when no inventory exists', async () => {
      prismaMock.inventory.findMany.mockResolvedValue([]);

      const result = await service.getAdminInventory({
        page: 1,
        limit: 20,
      });

      expect(result.data).toHaveLength(0);
      expect(result.pagination.total).toBe(0);
      expect(result.pagination.totalPages).toBe(0);
    });

    it('should search by product name and SKU', async () => {
      prismaMock.inventory.findMany.mockResolvedValue([adminInventory]);

      await service.getAdminInventory({
        page: 1,
        limit: 20,
        search: 'Premium',
      });

      expect(prismaMock.inventory.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            variant: expect.objectContaining({
              OR: expect.arrayContaining([
                expect.objectContaining({ sku: expect.any(Object) }),
                expect.objectContaining({ name: expect.any(Object) }),
                expect.objectContaining({ product: expect.any(Object) }),
              ]),
            }),
          }),
        }),
      );
    });

    it('should filter by active variant status', async () => {
      prismaMock.inventory.findMany.mockResolvedValue([adminInventory]);

      await service.getAdminInventory({
        page: 1,
        limit: 20,
        isActive: false,
      });

      expect(prismaMock.inventory.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            variant: { isActive: false },
          },
        }),
      );
    });
  });

  // Reserve stock

  it('should reserve stock atomically and record movement', async () => {
    txMock.$queryRaw.mockResolvedValue([
      { quantity: 10, reserved_quantity: 5 },
    ]);

    await expect(
      service.reserveStock(txMock as never, variantId, 3),
    ).resolves.toBeUndefined();

    expect(txMock.$queryRaw).toHaveBeenCalledTimes(1);

    expect(inventoryMovementMock.recordMovement).toHaveBeenCalledWith(
      txMock,
      expect.objectContaining({
        variantId,
        type: 'RESERVATION',
        quantityChanged: 0,
        previousQuantity: 10,
        newQuantity: 10,
        previousReserved: 2,
        newReserved: 5,
      }),
    );
  });

  it('should reject reservation when stock is insufficient', async () => {
    txMock.$queryRaw.mockResolvedValue([]);

    await expect(
      service.reserveStock(txMock as never, variantId, 20),
    ).rejects.toThrow(BadRequestException);

    expect(inventoryMovementMock.recordMovement).not.toHaveBeenCalled();
  });

  // Release reserved stock

  it('should release reserved stock and record movement', async () => {
    txMock.$queryRaw.mockResolvedValue([
      { quantity: 10, reserved_quantity: 0 },
    ]);

    await expect(
      service.releaseReservedStock(txMock as never, variantId, 2),
    ).resolves.toBeUndefined();

    expect(txMock.$queryRaw).toHaveBeenCalledTimes(1);

    expect(inventoryMovementMock.recordMovement).toHaveBeenCalledWith(
      txMock,
      expect.objectContaining({
        variantId,
        type: 'RELEASE',
        quantityChanged: 0,
        previousQuantity: 10,
        newQuantity: 10,
        previousReserved: 2,
        newReserved: 0,
      }),
    );
  });

  it('should reject releasing more stock than reserved', async () => {
    txMock.$queryRaw.mockResolvedValue([]);

    await expect(
      service.releaseReservedStock(txMock as never, variantId, 5),
    ).rejects.toThrow(BadRequestException);

    expect(inventoryMovementMock.recordMovement).not.toHaveBeenCalled();
  });

  // Deduct reserved stock

  it('should deduct reserved stock on shipment and record movement', async () => {
    txMock.$queryRaw.mockResolvedValue([{ quantity: 8, reserved_quantity: 0 }]);

    await expect(
      service.deductReservedStock(txMock as never, variantId, 2),
    ).resolves.toBeUndefined();

    expect(txMock.$queryRaw).toHaveBeenCalledTimes(1);

    expect(inventoryMovementMock.recordMovement).toHaveBeenCalledWith(
      txMock,
      expect.objectContaining({
        variantId,
        type: 'SHIPMENT',
        quantityChanged: -2,
        previousQuantity: 10,
        newQuantity: 8,
        previousReserved: 2,
        newReserved: 0,
      }),
    );
  });

  it('should reject shipment deduction when reserved stock is insufficient', async () => {
    txMock.$queryRaw.mockResolvedValue([]);

    await expect(
      service.deductReservedStock(txMock as never, variantId, 5),
    ).rejects.toThrow(BadRequestException);

    expect(inventoryMovementMock.recordMovement).not.toHaveBeenCalled();
  });

  // Restore stock

  it('should restore stock for returned items and record movement', async () => {
    txMock.$queryRaw.mockResolvedValue([
      { quantity: 12, reserved_quantity: 2 },
    ]);

    await expect(
      service.restoreStock(txMock as never, variantId, 2),
    ).resolves.toBeUndefined();

    expect(txMock.$queryRaw).toHaveBeenCalledTimes(1);

    expect(inventoryMovementMock.recordMovement).toHaveBeenCalledWith(
      txMock,
      expect.objectContaining({
        variantId,
        type: 'RETURN',
        quantityChanged: 2,
        previousQuantity: 10,
        newQuantity: 12,
        previousReserved: 2,
        newReserved: 2,
      }),
    );
  });

  it('should reject restoration when inventory does not exist', async () => {
    txMock.$queryRaw.mockResolvedValue([]);

    await expect(
      service.restoreStock(txMock as never, variantId, 2),
    ).rejects.toThrow(NotFoundException);

    expect(inventoryMovementMock.recordMovement).not.toHaveBeenCalled();
  });

  it('should propagate movement recording failures', async () => {
    txMock.$queryRaw.mockResolvedValue([
      { quantity: 10, reserved_quantity: 5 },
    ]);

    inventoryMovementMock.recordMovement.mockRejectedValue(
      new Error('Movement recording failed'),
    );

    await expect(
      service.reserveStock(txMock as never, variantId, 3),
    ).rejects.toThrow('Movement recording failed');
  });

  describe('getAdminInventorySummary', () => {
    it('should calculate inventory dashboard statistics', async () => {
      prismaMock.inventory.findMany.mockResolvedValue([
        { quantity: 10, reservedQuantity: 2, lowStockThreshold: 5 },
        { quantity: 6, reservedQuantity: 2, lowStockThreshold: 5 },
        { quantity: 5, reservedQuantity: 5, lowStockThreshold: 5 },
      ]);

      const result = await service.getAdminInventorySummary();

      expect(result).toEqual({
        totalVariants: 3,
        totalPhysicalStock: 21,
        totalReservedStock: 9,
        totalAvailableStock: 12,
        lowStockVariants: 1,
        outOfStockVariants: 1,
      });
    });

    it('should return zero statistics when inventory is empty', async () => {
      prismaMock.inventory.findMany.mockResolvedValue([]);

      const result = await service.getAdminInventorySummary();

      expect(result).toEqual({
        totalVariants: 0,
        totalPhysicalStock: 0,
        totalReservedStock: 0,
        totalAvailableStock: 0,
        lowStockVariants: 0,
        outOfStockVariants: 0,
      });
    });
  });

  it('should remove stock and record an admin adjustment', async () => {
    txMock.$queryRaw.mockResolvedValue([{ quantity: 7, reserved_quantity: 2 }]);

    await expect(
      service.adjustStock(variantId, 'admin-uuid-123', {
        type: InventoryAdjustmentType.REMOVE,
        quantity: 3,
        reason: 'Damaged stock removed',
      }),
    ).resolves.toBeUndefined();

    expect(inventoryMovementMock.recordMovement).toHaveBeenCalledWith(
      txMock,
      expect.objectContaining({
        variantId,
        actorId: 'admin-uuid-123',
        type: 'ADJUSTMENT',
        quantityChanged: -3,
        previousQuantity: 10,
        newQuantity: 7,
        previousReserved: 2,
        newReserved: 2,
        reason: 'Damaged stock removed',
      }),
    );
  });

  // Quantity validation

  it.each([0, -1, 1.5, NaN, Infinity])(
    'should reject invalid quantity: %s',
    async (quantity) => {
      await expect(
        service.reserveStock(txMock as never, variantId, quantity),
      ).rejects.toThrow(BadRequestException);
    },
  );
});

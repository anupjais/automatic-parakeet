import { BadRequestException, NotFoundException } from '@nestjs/common';

import { InventoryService } from './inventory.service.js';
import { PrismaService } from '../database/prisma.service.js';

describe('InventoryService', () => {
  let service: InventoryService;

  const variantId = 'variant-uuid-123';

  const inventory = {
    variantId,
    quantity: 10,
    reservedQuantity: 2,
    lowStockThreshold: 5,
  };

  const txMock = {
    $executeRaw: vi.fn(),
    inventory: {
      updateMany: vi.fn(),
    },
  };

  const prismaMock = {
    inventory: {
      findUnique: vi.fn(),
    },
  };

  beforeEach(() => {
    vi.clearAllMocks();

    service = new InventoryService(prismaMock as unknown as PrismaService);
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

  // Reserve stock

  it('should reserve stock atomically', async () => {
    txMock.$executeRaw.mockResolvedValue(1);

    await expect(
      service.reserveStock(txMock as never, variantId, 3),
    ).resolves.toBeUndefined();

    expect(txMock.$executeRaw).toHaveBeenCalledTimes(1);
  });

  it('should reject reservation when stock is insufficient', async () => {
    txMock.$executeRaw.mockResolvedValue(0);

    await expect(
      service.reserveStock(txMock as never, variantId, 20),
    ).rejects.toThrow(BadRequestException);
  });

  // Release reserved stock

  it('should release reserved stock', async () => {
    txMock.inventory.updateMany.mockResolvedValue({
      count: 1,
    });

    await expect(
      service.releaseReservedStock(txMock as never, variantId, 2),
    ).resolves.toBeUndefined();

    expect(txMock.inventory.updateMany).toHaveBeenCalledWith({
      where: {
        variantId,
        reservedQuantity: {
          gte: 2,
        },
      },
      data: {
        reservedQuantity: {
          decrement: 2,
        },
      },
    });
  });

  it('should reject releasing more stock than reserved', async () => {
    txMock.inventory.updateMany.mockResolvedValue({
      count: 0,
    });

    await expect(
      service.releaseReservedStock(txMock as never, variantId, 5),
    ).rejects.toThrow(BadRequestException);
  });

  // Deduct reserved stock

  it('should deduct reserved stock when an order is shipped', async () => {
    txMock.inventory.updateMany.mockResolvedValue({
      count: 1,
    });

    await expect(
      service.deductReservedStock(txMock as never, variantId, 2),
    ).resolves.toBeUndefined();

    expect(txMock.inventory.updateMany).toHaveBeenCalledWith({
      where: {
        variantId,
        quantity: {
          gte: 2,
        },
        reservedQuantity: {
          gte: 2,
        },
      },
      data: {
        quantity: {
          decrement: 2,
        },
        reservedQuantity: {
          decrement: 2,
        },
      },
    });
  });

  it('should reject shipment deduction when reserved stock is insufficient', async () => {
    txMock.inventory.updateMany.mockResolvedValue({
      count: 0,
    });

    await expect(
      service.deductReservedStock(txMock as never, variantId, 5),
    ).rejects.toThrow(BadRequestException);
  });

  // Restore stock

  it('should restore stock for returned items', async () => {
    txMock.inventory.updateMany.mockResolvedValue({
      count: 1,
    });

    await expect(
      service.restoreStock(txMock as never, variantId, 2),
    ).resolves.toBeUndefined();

    expect(txMock.inventory.updateMany).toHaveBeenCalledWith({
      where: { variantId },
      data: {
        quantity: {
          increment: 2,
        },
      },
    });
  });

  it('should reject restoration when inventory does not exist', async () => {
    txMock.inventory.updateMany.mockResolvedValue({
      count: 0,
    });

    await expect(
      service.restoreStock(txMock as never, variantId, 2),
    ).rejects.toThrow(NotFoundException);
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

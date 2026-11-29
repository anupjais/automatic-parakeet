import { BadRequestException, NotFoundException } from '@nestjs/common';

import { OrdersService } from './orders.service.js';
import { InventoryService } from '../inventory/inventory.service.js';
import { PrismaService } from '../database/prisma.service.js';

import { OrderStatus } from '../generated/prisma/enums.js';

import { FulfillmentStatus } from '../generated/prisma/enums.js';

describe('OrdersService', () => {
  let service: OrdersService;

  const userId = 'user-uuid-123';
  const orderId = 'order-uuid-123';
  const variantId = 'variant-uuid-123';

  const order = {
    id: orderId,
    userId,
    status: OrderStatus.PENDING,
    items: [
      {
        variantId,
        quantity: 2,
      },
    ],
  };

  const txMock = {
    $queryRaw: vi.fn(),
    order: {
      findFirst: vi.fn(),
      findUnique: vi.fn(),
      update: vi.fn(),
    },
    orderStatusHistory: {
      create: vi.fn(),
    },
    orderItem: {
      findMany: vi.fn(),
    },
  };

  const prismaMock = {
    $transaction: vi.fn(),
    order: {
      findMany: vi.fn(),
      count: vi.fn(),
    },
  };
  const inventoryServiceMock = {
    releaseReservedStock: vi.fn(),
    deductReservedStock: vi.fn(),
    restoreStock: vi.fn(),
  };

  beforeEach(() => {
    vi.clearAllMocks();

    prismaMock.$transaction.mockImplementation(async (operation) => {
      if (typeof operation === 'function') {
        return operation(txMock);
      }

      return Promise.all(operation);
    });

    service = new OrdersService(
      prismaMock as unknown as PrismaService,
      inventoryServiceMock as unknown as InventoryService,
    );
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  // Order history pagination

  describe('getUserOrders', () => {
    const mockOrders = [
      {
        id: 'order-1',
        orderNumber: 'ORD-001',
        status: OrderStatus.PENDING,
        fulfillmentStatus: FulfillmentStatus.PROCESSING,
        subtotal: 2000,
        discount: 0,
        shippingFee: 100,
        total: 2100,
        currency: 'INR',
        createdAt: new Date(),
        updatedAt: new Date(),
        items: [],
      },
    ];

    it('should return the first page with default pagination values', async () => {
      prismaMock.order.findMany.mockResolvedValue(mockOrders);
      prismaMock.order.count.mockResolvedValue(25);

      const result = await service.getUserOrders(userId, 1, 10);

      expect(result.data).toEqual(mockOrders);

      expect(result.pagination).toEqual({
        page: 1,
        limit: 10,
        total: 25,
        totalPages: 3,
      });

      expect(prismaMock.order.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { userId },
          skip: 0,
          take: 10,
          orderBy: { createdAt: 'desc' },
        }),
      );
    });

    it('should calculate skip correctly for subsequent pages', async () => {
      prismaMock.order.findMany.mockResolvedValue(mockOrders);
      prismaMock.order.count.mockResolvedValue(25);

      const result = await service.getUserOrders(userId, 2, 10);

      expect(result.pagination).toEqual({
        page: 2,
        limit: 10,
        total: 25,
        totalPages: 3,
      });

      expect(prismaMock.order.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          skip: 10,
          take: 10,
        }),
      );
    });

    it('should support custom page and limit values', async () => {
      prismaMock.order.findMany.mockResolvedValue(mockOrders);
      prismaMock.order.count.mockResolvedValue(50);

      const result = await service.getUserOrders(userId, 3, 5);

      expect(result.pagination).toEqual({
        page: 3,
        limit: 5,
        total: 50,
        totalPages: 10,
      });

      expect(prismaMock.order.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          skip: 10,
          take: 5,
        }),
      );
    });

    it('should return empty results when the user has no orders', async () => {
      prismaMock.order.findMany.mockResolvedValue([]);
      prismaMock.order.count.mockResolvedValue(0);

      const result = await service.getUserOrders(userId, 1, 10);

      expect(result).toEqual({
        data: [],
        pagination: {
          page: 1,
          limit: 10,
          total: 0,
          totalPages: 0,
        },
      });
    });

    it('should execute order retrieval and count within a transaction', async () => {
      prismaMock.order.findMany.mockResolvedValue(mockOrders);
      prismaMock.order.count.mockResolvedValue(1);

      await service.getUserOrders(userId, 1, 10);

      expect(prismaMock.$transaction).toHaveBeenCalledTimes(1);
      expect(prismaMock.order.findMany).toHaveBeenCalledTimes(1);
      expect(prismaMock.order.count).toHaveBeenCalledTimes(1);
    });
  });

  // Cancel order

  it('should cancel an eligible order and release reserved stock', async () => {
    txMock.order.findFirst.mockResolvedValue(order);

    txMock.order.update.mockResolvedValue({
      ...order,
      status: OrderStatus.CANCELLED,
    });

    inventoryServiceMock.releaseReservedStock.mockResolvedValue(undefined);
    txMock.orderStatusHistory.create.mockResolvedValue({});

    const result = await service.cancelOrder(userId, orderId);

    expect(result.status).toBe(OrderStatus.CANCELLED);

    expect(inventoryServiceMock.releaseReservedStock).toHaveBeenCalledWith(
      txMock,
      variantId,
      2,
    );

    expect(txMock.orderStatusHistory.create).toHaveBeenCalled();
  });

  it('should reject cancellation when the order does not belong to the user', async () => {
    txMock.order.findFirst.mockResolvedValue(null);

    await expect(service.cancelOrder(userId, orderId)).rejects.toThrow(
      NotFoundException,
    );

    expect(inventoryServiceMock.releaseReservedStock).not.toHaveBeenCalled();
    expect(txMock.order.update).not.toHaveBeenCalled();
  });

  it('should reject cancellation of a shipped order', async () => {
    txMock.order.findFirst.mockResolvedValue({
      ...order,
      status: OrderStatus.SHIPPED,
    });

    await expect(service.cancelOrder(userId, orderId)).rejects.toThrow(
      BadRequestException,
    );

    expect(inventoryServiceMock.releaseReservedStock).not.toHaveBeenCalled();
    expect(txMock.order.update).not.toHaveBeenCalled();
  });

  it('should rollback cancellation when inventory restoration fails', async () => {
    txMock.order.findFirst.mockResolvedValue(order);

    inventoryServiceMock.releaseReservedStock.mockRejectedValue(
      new BadRequestException('Insufficient reserved stock'),
    );

    await expect(service.cancelOrder(userId, orderId)).rejects.toThrow(
      BadRequestException,
    );

    expect(txMock.order.update).not.toHaveBeenCalled();
    expect(txMock.orderStatusHistory.create).not.toHaveBeenCalled();
  });

  it('should reject repeated cancellation', async () => {
    txMock.order.findFirst.mockResolvedValue({
      ...order,
      status: OrderStatus.CANCELLED,
    });

    await expect(service.cancelOrder(userId, orderId)).rejects.toThrow(
      BadRequestException,
    );

    expect(inventoryServiceMock.releaseReservedStock).not.toHaveBeenCalled();

    expect(txMock.order.update).not.toHaveBeenCalled();
  });

  // Shipment and inventory deduction

  it('should deduct reserved stock when an order is shipped', async () => {
    txMock.order.findUnique.mockResolvedValue({
      ...order,
      status: OrderStatus.PROCESSING,
      fulfillmentStatus: FulfillmentStatus.PROCESSING,
    });

    txMock.orderItem.findMany.mockResolvedValue([
      {
        variantId,
        quantity: 2,
      },
    ]);

    inventoryServiceMock.deductReservedStock.mockResolvedValue(undefined);

    txMock.order.update.mockResolvedValue({
      ...order,
      status: OrderStatus.SHIPPED,
      fulfillmentStatus: FulfillmentStatus.SHIPPED,
    });

    txMock.orderStatusHistory.create.mockResolvedValue({});

    const result = await service.updateOrderStatus(orderId, userId, {
      status: OrderStatus.SHIPPED,
      fulfillmentStatus: FulfillmentStatus.SHIPPED,
    });

    expect(result.status).toBe(OrderStatus.SHIPPED);

    expect(inventoryServiceMock.deductReservedStock).toHaveBeenCalledWith(
      txMock,
      variantId,
      2,
    );

    expect(txMock.order.update).toHaveBeenCalledWith({
      where: { id: orderId },
      data: expect.objectContaining({
        status: OrderStatus.SHIPPED,
        fulfillmentStatus: FulfillmentStatus.SHIPPED,
        shippedAt: expect.any(Date),
      }),
    });
  });

  it('should reject repeated shipment and prevent duplicate stock deduction', async () => {
    txMock.order.findUnique.mockResolvedValue({
      ...order,
      status: OrderStatus.SHIPPED,
      fulfillmentStatus: FulfillmentStatus.SHIPPED,
    });

    await expect(
      service.updateOrderStatus(orderId, userId, {
        status: OrderStatus.SHIPPED,
        fulfillmentStatus: FulfillmentStatus.SHIPPED,
      }),
    ).rejects.toThrow(BadRequestException);

    expect(txMock.orderItem.findMany).not.toHaveBeenCalled();

    expect(inventoryServiceMock.deductReservedStock).not.toHaveBeenCalled();

    expect(txMock.order.update).not.toHaveBeenCalled();
  });

  it('should set deliveredAt when an order is delivered', async () => {
    const shippedAt = new Date('2026-11-28T10:00:00.000Z');

    txMock.order.findUnique.mockResolvedValue({
      ...order,
      status: OrderStatus.SHIPPED,
      fulfillmentStatus: FulfillmentStatus.SHIPPED,
      shippedAt,
      deliveredAt: null,
    });

    txMock.order.update.mockResolvedValue({
      ...order,
      status: OrderStatus.DELIVERED,
      fulfillmentStatus: FulfillmentStatus.DELIVERED,
      shippedAt,
      deliveredAt: new Date(),
    });

    txMock.orderStatusHistory.create.mockResolvedValue({});

    await service.updateOrderStatus(orderId, userId, {
      status: OrderStatus.DELIVERED,
      fulfillmentStatus: FulfillmentStatus.DELIVERED,
    });

    expect(txMock.order.update).toHaveBeenCalledWith({
      where: { id: orderId },
      data: expect.objectContaining({
        status: OrderStatus.DELIVERED,
        fulfillmentStatus: FulfillmentStatus.DELIVERED,
        deliveredAt: expect.any(Date),
      }),
    });

    expect(txMock.orderStatusHistory.create).toHaveBeenCalledTimes(2);
  });

  it('should reject delivery when both statuses are not DELIVERED', async () => {
    txMock.order.findUnique.mockResolvedValue({
      ...order,
      status: OrderStatus.SHIPPED,
      fulfillmentStatus: FulfillmentStatus.SHIPPED,
    });

    await expect(
      service.updateOrderStatus(orderId, userId, {
        status: OrderStatus.DELIVERED,
      }),
    ).rejects.toThrow(BadRequestException);

    expect(txMock.order.update).not.toHaveBeenCalled();
    expect(txMock.orderStatusHistory.create).not.toHaveBeenCalled();
  });

  // Return request

  it('should allow a user to request a return for a delivered order', async () => {
    txMock.order.findFirst.mockResolvedValue({
      ...order,
      status: OrderStatus.DELIVERED,
      fulfillmentStatus: FulfillmentStatus.DELIVERED,
    });

    txMock.order.update.mockResolvedValue({
      ...order,
      status: OrderStatus.DELIVERED,
      fulfillmentStatus: FulfillmentStatus.RETURN_REQUESTED,
    });

    txMock.orderStatusHistory.create.mockResolvedValue({});

    const result = await service.requestReturn(userId, orderId, {
      reason: 'Product is defective',
    });

    expect(result.fulfillmentStatus).toBe(FulfillmentStatus.RETURN_REQUESTED);

    expect(txMock.orderStatusHistory.create).toHaveBeenCalled();
  });

  it('should reject a return request when the order is not delivered', async () => {
    txMock.order.findFirst.mockResolvedValue({
      ...order,
      status: OrderStatus.PROCESSING,
      fulfillmentStatus: FulfillmentStatus.PROCESSING,
    });

    await expect(
      service.requestReturn(userId, orderId, {
        reason: 'Product is defective',
      }),
    ).rejects.toThrow(BadRequestException);

    expect(txMock.order.update).not.toHaveBeenCalled();
  });

  it('should reject a return request when the order does not belong to the user', async () => {
    txMock.order.findFirst.mockResolvedValue(null);

    await expect(
      service.requestReturn(userId, orderId, {
        reason: 'Product is defective',
      }),
    ).rejects.toThrow(NotFoundException);

    expect(txMock.order.update).not.toHaveBeenCalled();
  });

  // Return completion

  it('should complete a return and restore inventory', async () => {
    txMock.order.findUnique.mockResolvedValue({
      ...order,
      status: OrderStatus.DELIVERED,
      fulfillmentStatus: FulfillmentStatus.RETURN_REQUESTED,
    });

    txMock.orderItem.findMany.mockResolvedValue([
      {
        variantId,
        quantity: 2,
      },
    ]);

    inventoryServiceMock.restoreStock.mockResolvedValue(undefined);

    txMock.order.update.mockResolvedValue({
      ...order,
      status: OrderStatus.DELIVERED,
      fulfillmentStatus: FulfillmentStatus.RETURNED,
    });

    txMock.orderStatusHistory.create.mockResolvedValue({});

    const result = await service.completeReturn(orderId, userId);

    expect(result.fulfillmentStatus).toBe(FulfillmentStatus.RETURNED);

    expect(inventoryServiceMock.restoreStock).toHaveBeenCalledWith(
      txMock,
      variantId,
      2,
    );

    expect(txMock.orderStatusHistory.create).toHaveBeenCalled();
  });

  it('should reject return completion when a return was not requested', async () => {
    txMock.order.findUnique.mockResolvedValue({
      ...order,
      status: OrderStatus.DELIVERED,
      fulfillmentStatus: FulfillmentStatus.DELIVERED,
    });

    await expect(service.completeReturn(orderId, userId)).rejects.toThrow(
      BadRequestException,
    );

    expect(inventoryServiceMock.restoreStock).not.toHaveBeenCalled();

    expect(txMock.order.update).not.toHaveBeenCalled();
  });

  it('should reject repeated return completion', async () => {
    txMock.order.findUnique.mockResolvedValue({
      ...order,
      status: OrderStatus.DELIVERED,
      fulfillmentStatus: FulfillmentStatus.RETURNED,
    });

    await expect(service.completeReturn(orderId, userId)).rejects.toThrow(
      BadRequestException,
    );

    expect(inventoryServiceMock.restoreStock).not.toHaveBeenCalled();

    expect(txMock.order.update).not.toHaveBeenCalled();
  });
});

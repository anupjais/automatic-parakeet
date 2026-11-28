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
  };

  const inventoryServiceMock = {
    releaseReservedStock: vi.fn(),
    deductReservedStock: vi.fn(),
    restoreStock: vi.fn(),
  };

  beforeEach(() => {
    vi.clearAllMocks();

    prismaMock.$transaction.mockImplementation(async (callback) =>
      callback(txMock),
    );

    service = new OrdersService(
      prismaMock as unknown as PrismaService,
      inventoryServiceMock as unknown as InventoryService,
    );
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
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

    expect(txMock.order.update).toHaveBeenCalled();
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
  // });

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

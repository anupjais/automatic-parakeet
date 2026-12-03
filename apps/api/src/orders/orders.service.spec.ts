import { Prisma } from '../generated/prisma/client.js';
import { BadRequestException, NotFoundException } from '@nestjs/common';

import { OrderStatus } from '../generated/prisma/enums.js';
import { FulfillmentStatus } from '../generated/prisma/enums.js';
import { ProductStatus } from '../generated/prisma/enums.js';

import { OrdersService } from './orders.service.js';
import { InventoryService } from '../inventory/inventory.service.js';
import { PrismaService } from '../database/prisma.service.js';
import { EmailService } from '../email/email.service.js';

import { UpdateShipmentDto } from './dto/update-shipment.dto.js';
import { CreateOrderDto } from './dto/create-order.dto.js';
import { GetAdminOrdersQueryDto } from './dto/get-admin-orders-query.dto.js';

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
      create: vi.fn(),
    },
    orderStatusHistory: {
      create: vi.fn(),
    },
    orderItem: {
      findMany: vi.fn(),
    },
    address: {
      findFirst: vi.fn(),
    },
    cart: {
      findUnique: vi.fn(),
    },
    cartItem: {
      deleteMany: vi.fn(),
    },
    user: {
      findUnique: vi.fn(),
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
    reserveStock: vi.fn(),
    releaseReservedStock: vi.fn(),
    deductReservedStock: vi.fn(),
    restoreStock: vi.fn(),
  };

  const emailServiceMock = {
    sendOrderConfirmationEmail: vi.fn().mockResolvedValue(undefined),
    sendShipmentNotificationEmail: vi.fn().mockResolvedValue(undefined),
    sendDeliveryNotificationEmail: vi.fn().mockResolvedValue(undefined),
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
      emailServiceMock as unknown as EmailService,
    );
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('createOrder', () => {
    it('should create an order and send confirmation email after transaction commits', async () => {
      const address = {
        id: 'address-123',
        userId,
        fullName: 'Test Customer',
        phone: '9876543210',
        addressLine1: 'Street 1',
        addressLine2: null,
        city: 'Pune',
        state: 'Maharashtra',
        postalCode: '411001',
        country: 'India',
      };

      const cart = {
        id: 'cart-123',
        items: [
          {
            variantId,
            quantity: 2,
            variant: {
              isActive: true,
              price: new Prisma.Decimal(1000),
              name: 'Medium',
              sku: 'SKU-001',
              product: {
                name: 'Test Product',
                status: ProductStatus.ACTIVE,
                deletedAt: null,
                category: { isActive: true },
              },
            },
          },
        ],
      };

      const createdOrder = {
        ...order,
        orderNumber: 'ORD-20261130-ABC12345',
        total: { toString: () => '2000' },
        currency: 'INR',
        items: [],
      };

      txMock.address.findFirst.mockResolvedValue(address);
      txMock.cart.findUnique.mockResolvedValue(cart);
      txMock.order.create.mockResolvedValue(createdOrder);
      txMock.orderStatusHistory.create.mockResolvedValue({});
      txMock.cartItem.deleteMany.mockResolvedValue({ count: 1 });
      txMock.user.findUnique.mockResolvedValue({
        email: 'customer@example.com',
      });
      inventoryServiceMock.reserveStock.mockResolvedValue(undefined);

      const result = await service.createOrder(userId, {
        addressId: address.id,
      } as CreateOrderDto);

      expect(result).toEqual(createdOrder);

      expect(emailServiceMock.sendOrderConfirmationEmail).toHaveBeenCalledWith(
        'customer@example.com',
        createdOrder,
      );
    });

    it('should not send confirmation email when order creation fails', async () => {
      txMock.address.findFirst.mockResolvedValue({
        id: 'address-123',
        userId,
      });

      txMock.cart.findUnique.mockResolvedValue({
        id: 'cart-123',
        items: [],
      });

      await expect(
        service.createOrder(userId, {
          addressId: 'address-123',
        } as CreateOrderDto),
      ).rejects.toThrow(BadRequestException);

      expect(
        emailServiceMock.sendOrderConfirmationEmail,
      ).not.toHaveBeenCalled();
    });

    it('should create the order even when confirmation email delivery fails', async () => {
      const address = {
        id: 'address-123',
        userId,
        fullName: 'Test Customer',
        phone: '9876543210',
        addressLine1: 'Street 1',
        addressLine2: null,
        city: 'Pune',
        state: 'Maharashtra',
        postalCode: '411001',
        country: 'India',
      };

      const cart = {
        id: 'cart-123',
        items: [
          {
            variantId,
            quantity: 2,
            variant: {
              isActive: true,
              price: new Prisma.Decimal(1000),
              name: 'Medium',
              sku: 'SKU-001',
              product: {
                name: 'Test Product',
                status: ProductStatus.ACTIVE,
                deletedAt: null,
                category: { isActive: true },
              },
            },
          },
        ],
      };

      const createdOrder = {
        ...order,
        orderNumber: 'ORD-20261130-ABC12345',
        total: new Prisma.Decimal(2000),
        currency: 'INR',
        items: [],
      };

      txMock.address.findFirst.mockResolvedValue(address);
      txMock.cart.findUnique.mockResolvedValue(cart);
      txMock.order.create.mockResolvedValue(createdOrder);
      txMock.orderStatusHistory.create.mockResolvedValue({});
      txMock.cartItem.deleteMany.mockResolvedValue({ count: 1 });
      txMock.user.findUnique.mockResolvedValue({
        email: 'customer@example.com',
      });
      inventoryServiceMock.reserveStock.mockResolvedValue(undefined);

      emailServiceMock.sendOrderConfirmationEmail.mockRejectedValueOnce(
        new Error('Resend delivery failed'),
      );

      const result = await service.createOrder(userId, {
        addressId: address.id,
      } as CreateOrderDto);

      expect(result).toEqual(createdOrder);

      expect(emailServiceMock.sendOrderConfirmationEmail).toHaveBeenCalledWith(
        'customer@example.com',
        createdOrder,
      );
    });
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

  it('should keep the order delivered when delivery notification fails', async () => {
    txMock.order.findUnique.mockResolvedValue({
      ...order,
      status: OrderStatus.SHIPPED,
      fulfillmentStatus: FulfillmentStatus.SHIPPED,
      deliveredAt: null,
    });

    txMock.order.update.mockResolvedValue({
      ...order,
      status: OrderStatus.DELIVERED,
      fulfillmentStatus: FulfillmentStatus.DELIVERED,
      deliveredAt: new Date(),
    });

    txMock.orderStatusHistory.create.mockResolvedValue({});
    txMock.user.findUnique.mockResolvedValue({
      email: 'customer@example.com',
    });

    emailServiceMock.sendDeliveryNotificationEmail.mockRejectedValueOnce(
      new Error('Resend delivery failed'),
    );

    const result = await service.updateOrderStatus(orderId, userId, {
      status: OrderStatus.DELIVERED,
      fulfillmentStatus: FulfillmentStatus.DELIVERED,
    });

    expect(result.status).toBe(OrderStatus.DELIVERED);
    expect(
      emailServiceMock.sendDeliveryNotificationEmail,
    ).toHaveBeenCalledTimes(1);
  });

  it('should not send delivery notification when customer email is unavailable', async () => {
    txMock.order.findUnique.mockResolvedValue({
      ...order,
      status: OrderStatus.SHIPPED,
      fulfillmentStatus: FulfillmentStatus.SHIPPED,
      deliveredAt: null,
    });

    txMock.order.update.mockResolvedValue({
      ...order,
      status: OrderStatus.DELIVERED,
      fulfillmentStatus: FulfillmentStatus.DELIVERED,
      deliveredAt: new Date(),
    });

    txMock.orderStatusHistory.create.mockResolvedValue({});
    txMock.user.findUnique.mockResolvedValue(null);

    const result = await service.updateOrderStatus(orderId, userId, {
      status: OrderStatus.DELIVERED,
      fulfillmentStatus: FulfillmentStatus.DELIVERED,
    });

    expect(result.status).toBe(OrderStatus.DELIVERED);
    expect(
      emailServiceMock.sendDeliveryNotificationEmail,
    ).not.toHaveBeenCalled();
  });

  describe('getAdminOrders', () => {
    const mockOrders = [
      {
        id: 'order-1',
        orderNumber: 'ORD-001',
        status: OrderStatus.PENDING,
        fulfillmentStatus: FulfillmentStatus.UNFULFILLED,
        user: {
          id: userId,
          name: 'Test Customer',
          email: 'customer@example.com',
        },
        items: [],
      },
    ];

    it('should return paginated admin orders', async () => {
      prismaMock.order.findMany.mockResolvedValue(mockOrders);
      prismaMock.order.count.mockResolvedValue(25);

      const query = {
        page: 1,
        limit: 10,
      } as GetAdminOrdersQueryDto;

      const result = await service.getAdminOrders(query);

      expect(result.data).toEqual(mockOrders);
      expect(result.pagination).toEqual({
        page: 1,
        limit: 10,
        total: 25,
        totalPages: 3,
      });

      expect(prismaMock.order.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          skip: 0,
          take: 10,
          orderBy: { createdAt: 'desc' },
        }),
      );
    });

    it('should search by order number, customer name and email', async () => {
      prismaMock.order.findMany.mockResolvedValue(mockOrders);
      prismaMock.order.count.mockResolvedValue(1);

      await service.getAdminOrders({
        page: 1,
        limit: 20,
        search: 'customer',
      } as GetAdminOrdersQueryDto);

      expect(prismaMock.order.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            OR: [
              {
                orderNumber: {
                  contains: 'customer',
                  mode: 'insensitive',
                },
              },
              {
                user: {
                  name: {
                    contains: 'customer',
                    mode: 'insensitive',
                  },
                },
              },
              {
                user: {
                  email: {
                    contains: 'customer',
                    mode: 'insensitive',
                  },
                },
              },
            ],
          },
        }),
      );
    });

    it('should filter orders by order and fulfillment status', async () => {
      prismaMock.order.findMany.mockResolvedValue(mockOrders);
      prismaMock.order.count.mockResolvedValue(1);

      await service.getAdminOrders({
        page: 1,
        limit: 20,
        status: OrderStatus.PENDING,
        fulfillmentStatus: FulfillmentStatus.UNFULFILLED,
      } as GetAdminOrdersQueryDto);

      expect(prismaMock.order.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            status: OrderStatus.PENDING,
            fulfillmentStatus: FulfillmentStatus.UNFULFILLED,
          },
        }),
      );
    });

    it('should filter orders by date range', async () => {
      prismaMock.order.findMany.mockResolvedValue(mockOrders);
      prismaMock.order.count.mockResolvedValue(1);

      const fromDate = '2026-12-01T00:00:00.000Z';
      const toDate = '2026-12-02T23:59:59.999Z';

      await service.getAdminOrders({
        page: 1,
        limit: 20,
        fromDate,
        toDate,
      } as GetAdminOrdersQueryDto);

      expect(prismaMock.order.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            createdAt: {
              gte: new Date(fromDate),
              lte: new Date(toDate),
            },
          },
        }),
      );
    });

    it('should return empty results when no orders match', async () => {
      prismaMock.order.findMany.mockResolvedValue([]);
      prismaMock.order.count.mockResolvedValue(0);

      const result = await service.getAdminOrders({
        page: 1,
        limit: 20,
      } as GetAdminOrdersQueryDto);

      expect(result).toEqual({
        data: [],
        pagination: {
          page: 1,
          limit: 20,
          total: 0,
          totalPages: 0,
        },
      });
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

  it('should set deliveredAt and send delivery notification after transaction commits', async () => {
    const shippedAt = new Date('2026-11-28T10:00:00.000Z');
    const deliveredAt = new Date('2026-11-30T10:00:00.000Z');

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
      deliveredAt,
    });

    txMock.orderStatusHistory.create.mockResolvedValue({});
    txMock.user.findUnique.mockResolvedValue({
      email: 'customer@example.com',
    });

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

    expect(txMock.user.findUnique).toHaveBeenCalledWith({
      where: { id: userId },
      select: { email: true },
    });

    expect(emailServiceMock.sendDeliveryNotificationEmail).toHaveBeenCalledWith(
      'customer@example.com',
      expect.objectContaining({
        status: OrderStatus.DELIVERED,
      }),
    );

    expect(
      emailServiceMock.sendShipmentNotificationEmail,
    ).not.toHaveBeenCalled();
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

  describe('updateShipment', () => {
    const shippedOrder = {
      ...order,
      status: OrderStatus.SHIPPED,
      fulfillmentStatus: FulfillmentStatus.SHIPPED,
    };

    const shipmentDto = {
      trackingNumber: 'TRACK123456',
      carrier: 'BlueDart',
      trackingUrl: 'https://tracking.example.com/TRACK123456',
      estimatedDeliveryAt: '2026-12-05T10:00:00.000Z',
    } as UpdateShipmentDto;

    it('should update shipment details and send tracking notification', async () => {
      const updatedOrder = {
        ...shippedOrder,
        trackingNumber: shipmentDto.trackingNumber,
        carrier: shipmentDto.carrier,
        trackingUrl: shipmentDto.trackingUrl,
        estimatedDeliveryAt: new Date(shipmentDto.estimatedDeliveryAt!),
      };

      txMock.order.findUnique.mockResolvedValue(shippedOrder);
      txMock.order.update.mockResolvedValue(updatedOrder);
      txMock.user.findUnique.mockResolvedValue({
        email: 'customer@example.com',
      });

      const result = await service.updateShipment(orderId, shipmentDto);

      expect(result).toEqual(updatedOrder);

      expect(txMock.order.update).toHaveBeenCalledWith({
        where: { id: orderId },
        data: expect.objectContaining({
          trackingNumber: shipmentDto.trackingNumber,
          carrier: shipmentDto.carrier,
          trackingUrl: shipmentDto.trackingUrl,
          estimatedDeliveryAt: expect.any(Date),
        }),
      });

      expect(
        emailServiceMock.sendShipmentNotificationEmail,
      ).toHaveBeenCalledWith('customer@example.com', updatedOrder);
    });

    it('should reject shipment updates for a non-existent order', async () => {
      txMock.order.findUnique.mockResolvedValue(null);

      await expect(
        service.updateShipment(orderId, shipmentDto),
      ).rejects.toThrow(NotFoundException);

      expect(txMock.order.update).not.toHaveBeenCalled();
      expect(
        emailServiceMock.sendShipmentNotificationEmail,
      ).not.toHaveBeenCalled();
    });

    it('should reject shipment updates for an order that is not shipped', async () => {
      txMock.order.findUnique.mockResolvedValue(order);

      await expect(
        service.updateShipment(orderId, shipmentDto),
      ).rejects.toThrow(BadRequestException);

      expect(txMock.order.update).not.toHaveBeenCalled();
      expect(
        emailServiceMock.sendShipmentNotificationEmail,
      ).not.toHaveBeenCalled();
    });

    it('should update shipment details even when notification delivery fails', async () => {
      const updatedOrder = {
        ...shippedOrder,
        trackingNumber: shipmentDto.trackingNumber,
      };

      txMock.order.findUnique.mockResolvedValue(shippedOrder);
      txMock.order.update.mockResolvedValue(updatedOrder);
      txMock.user.findUnique.mockResolvedValue({
        email: 'customer@example.com',
      });

      emailServiceMock.sendShipmentNotificationEmail.mockRejectedValueOnce(
        new Error('Resend delivery failed'),
      );

      const result = await service.updateShipment(orderId, shipmentDto);

      expect(result).toEqual(updatedOrder);
    });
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

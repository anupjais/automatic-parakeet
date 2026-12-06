import {
  BadRequestException,
  Injectable,
  NotFoundException,
  Logger,
} from '@nestjs/common';
import { randomBytes } from 'node:crypto';

import { PrismaService } from '../database/prisma.service.js';
import { Prisma } from '../generated/prisma/client.js';

import {
  OrderStatus,
  OrderStatusEventType,
  ProductStatus,
  FulfillmentStatus,
} from '../generated/prisma/enums.js';

import { InventoryService } from '../inventory/inventory.service.js';
import { CreateOrderDto } from './dto/create-order.dto.js';

import { UpdateOrderStatusDto } from './dto/update-order-status.dto.js';
import { CreateReturnRequestDto } from './dto/create-return-request.dto.js';
import { UpdateShipmentDto } from './dto/update-shipment.dto.js';

import { EmailService } from '../email/email.service.js';
import { GetAdminOrdersQueryDto } from './dto/get-admin-orders-query.dto.js';

@Injectable()
export class OrdersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly inventoryService: InventoryService,
    private readonly emailService: EmailService,
  ) {}

  // Generate a human-readable unique order number
  private generateOrderNumber(): string {
    const date = new Date().toISOString().slice(0, 10).replace(/-/g, '');

    const reference = randomBytes(4).toString('hex').toUpperCase();

    return `ORD-${date}-${reference}`;
  }

  private validateOrderStatusTransition(
    current: OrderStatus,
    next: OrderStatus,
  ): void {
    const allowedTransitions: Record<OrderStatus, OrderStatus[]> = {
      [OrderStatus.PENDING]: [OrderStatus.CONFIRMED, OrderStatus.CANCELLED],
      [OrderStatus.CONFIRMED]: [OrderStatus.PROCESSING, OrderStatus.CANCELLED],
      [OrderStatus.PROCESSING]: [OrderStatus.SHIPPED, OrderStatus.CANCELLED],
      [OrderStatus.SHIPPED]: [OrderStatus.DELIVERED],
      [OrderStatus.DELIVERED]: [],
      [OrderStatus.CANCELLED]: [],
      [OrderStatus.REFUNDED]: [],
    };

    if (!allowedTransitions[current].includes(next)) {
      throw new BadRequestException(
        `Invalid order status transition: ${current} -> ${next}`,
      );
    }
  }

  private validateFulfillmentTransition(
    current: FulfillmentStatus,
    next: FulfillmentStatus,
  ): void {
    const allowedTransitions: Record<FulfillmentStatus, FulfillmentStatus[]> = {
      [FulfillmentStatus.UNFULFILLED]: [FulfillmentStatus.PROCESSING],
      [FulfillmentStatus.PROCESSING]: [FulfillmentStatus.SHIPPED],
      [FulfillmentStatus.SHIPPED]: [FulfillmentStatus.DELIVERED],
      [FulfillmentStatus.DELIVERED]: [FulfillmentStatus.RETURN_REQUESTED],
      [FulfillmentStatus.RETURN_REQUESTED]: [FulfillmentStatus.RETURNED],
      [FulfillmentStatus.RETURNED]: [],
    };

    if (!allowedTransitions[current].includes(next)) {
      throw new BadRequestException(
        `Invalid fulfillment status transition: ${current} -> ${next}`,
      );
    }
  }

  private readonly logger = new Logger(OrdersService.name);
  // Create customer order

  async createOrder(userId: string, dto: CreateOrderDto) {
    const result = await this.prisma.$transaction(async (tx) => {
      // Validate shipping address ownership
      const address = await tx.address.findFirst({
        where: {
          id: dto.addressId,
          userId,
        },
      });

      if (!address) {
        throw new NotFoundException('Shipping address not found');
      }

      // Retrieve customer cart
      const cart = await tx.cart.findUnique({
        where: { userId },
        include: {
          items: {
            include: {
              variant: {
                include: {
                  product: {
                    include: {
                      category: true,
                    },
                  },
                },
              },
            },
          },
        },
      });

      if (!cart || cart.items.length === 0) {
        throw new BadRequestException('Cart is empty');
      }

      // Validate cart items
      for (const item of cart.items) {
        const { variant } = item;

        if (
          !variant.isActive ||
          variant.product.status !== ProductStatus.ACTIVE ||
          variant.product.deletedAt !== null ||
          !variant.product.category.isActive
        ) {
          throw new BadRequestException(
            `Product ${variant.product.name} is no longer available`,
          );
        }
      }

      const subtotal = cart.items.reduce(
        (total, item) => total.add(item.variant.price.mul(item.quantity)),
        new Prisma.Decimal(0),
      );

      const discount = new Prisma.Decimal(0);
      const shippingFee = new Prisma.Decimal(0);
      const total = subtotal.minus(discount).plus(shippingFee);

      // Reserve inventory atomically
      for (const item of cart.items) {
        await this.inventoryService.reserveStock(
          tx,
          item.variantId,
          item.quantity,
        );
      }

      // Create order and order items
      const order = await tx.order.create({
        data: {
          orderNumber: this.generateOrderNumber(),
          userId,
          status: OrderStatus.PENDING,

          shippingName: address.fullName,
          shippingPhone: address.phone,
          shippingAddress: [address.addressLine1, address.addressLine2]
            .filter(Boolean)
            .join(', '),
          shippingCity: address.city,
          shippingState: address.state,
          shippingPostalCode: address.postalCode,
          shippingCountry: address.country,

          subtotal,
          discount,
          shippingFee,
          total,
          currency: 'INR',
          notes: dto.notes,

          items: {
            create: cart.items.map((item) => ({
              variantId: item.variantId,
              productName: item.variant.product.name,
              variantName: item.variant.name,
              sku: item.variant.sku,
              quantity: item.quantity,
              unitPrice: item.variant.price,
              lineTotal: item.variant.price.mul(item.quantity),
            })),
          },
        },
        include: {
          items: true,
        },
      });

      // Record initial order status
      await tx.orderStatusHistory.create({
        data: {
          orderId: order.id,
          actorId: userId,
          eventType: OrderStatusEventType.ORDER_STATUS,
          fromStatus: null,
          toStatus: OrderStatus.PENDING,
          note: 'Order created',
        },
      });

      // Clear cart only after successful order creation
      await tx.cartItem.deleteMany({
        where: {
          cartId: cart.id,
        },
      });

      // Retrieve customer email
      const customer = await tx.user.findUnique({
        where: { id: userId },
        select: { email: true },
      });

      return {
        order,
        customerEmail: customer?.email,
      };
    });

    // Send confirmation email after transaction commits
    if (result.customerEmail) {
      try {
        await this.emailService.sendOrderConfirmationEmail(
          result.customerEmail,
          result.order,
        );
      } catch (error) {
        this.logger.error('Order confirmation notification failed', error);
      }
    }

    return result.order;
  }

  async getUserOrders(userId: string, page: number, limit: number) {
    const skip = (page - 1) * limit;

    const [orders, total] = await this.prisma.$transaction([
      this.prisma.order.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
        select: {
          id: true,
          orderNumber: true,
          status: true,
          fulfillmentStatus: true,
          subtotal: true,
          discount: true,
          shippingFee: true,
          total: true,
          currency: true,
          createdAt: true,
          updatedAt: true,
          items: {
            select: {
              id: true,
              productName: true,
              variantName: true,
              sku: true,
              quantity: true,
              unitPrice: true,
              lineTotal: true,
            },
          },
        },
      }),
      this.prisma.order.count({
        where: { userId },
      }),
    ]);

    return {
      data: orders,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async getAdminOrders(query: GetAdminOrdersQueryDto) {
    const { page, limit, search, status, fulfillmentStatus, fromDate, toDate } =
      query;

    const skip = (page - 1) * limit;

    const where: Prisma.OrderWhereInput = {
      ...(status && { status }),
      ...(fulfillmentStatus && { fulfillmentStatus }),
      ...(search && {
        OR: [
          {
            orderNumber: {
              contains: search,
              mode: 'insensitive',
            },
          },
          {
            user: {
              name: {
                contains: search,
                mode: 'insensitive',
              },
            },
          },
          {
            user: {
              email: {
                contains: search,
                mode: 'insensitive',
              },
            },
          },
        ],
      }),
      ...((fromDate || toDate) && {
        createdAt: {
          ...(fromDate && { gte: new Date(fromDate) }),
          ...(toDate && { lte: new Date(toDate) }),
        },
      }),
    };

    const [orders, total] = await this.prisma.$transaction([
      this.prisma.order.findMany({
        where,
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
          items: true,
        },
        orderBy: {
          createdAt: 'desc',
        },
        skip,
        take: limit,
      }),
      this.prisma.order.count({ where }),
    ]);

    return {
      data: orders,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async getOrderById(userId: string, orderId: string) {
    const order = await this.prisma.order.findFirst({
      where: {
        id: orderId,
        userId,
      },
      include: {
        items: true,
        statusHistory: {
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    if (!order) {
      throw new NotFoundException('Order not found');
    }

    return order;
  }

  async updateOrderStatus(
    orderId: string,
    actorId: string,
    dto: UpdateOrderStatusDto,
  ) {
    const result = await this.prisma.$transaction(async (tx) => {
      // Serialize concurrent updates to the same order.
      await tx.$queryRaw`
      SELECT 1
      FROM (
        SELECT pg_advisory_xact_lock(
          hashtextextended(${orderId}, 2)
        )
      ) AS advisory_lock
    `;

      const order = await tx.order.findUnique({
        where: { id: orderId },
      });

      if (!order) {
        throw new NotFoundException('Order not found');
      }

      if (!dto.status && !dto.fulfillmentStatus) {
        throw new BadRequestException('At least one status must be provided');
      }

      // Prevent cancellation through the generic status endpoint.
      if (dto.status === OrderStatus.CANCELLED) {
        throw new BadRequestException(
          'Use the dedicated cancellation workflow to cancel an order',
        );
      }

      // Prevent return updates through the generic status endpoint.
      if (
        dto.fulfillmentStatus === FulfillmentStatus.RETURN_REQUESTED ||
        dto.fulfillmentStatus === FulfillmentStatus.RETURNED
      ) {
        throw new BadRequestException(
          'Use the dedicated return workflow to update return status',
        );
      }

      // Validate order status transition.
      if (dto.status && dto.status !== order.status) {
        this.validateOrderStatusTransition(order.status, dto.status);
      }

      // Validate fulfillment status transition.
      if (
        dto.fulfillmentStatus &&
        dto.fulfillmentStatus !== order.fulfillmentStatus
      ) {
        this.validateFulfillmentTransition(
          order.fulfillmentStatus,
          dto.fulfillmentStatus,
        );
      }

      // Detect shipping and delivery transitions.
      const isShipping =
        dto.status === OrderStatus.SHIPPED ||
        dto.fulfillmentStatus === FulfillmentStatus.SHIPPED;

      const isDelivering =
        dto.status === OrderStatus.DELIVERED ||
        dto.fulfillmentStatus === FulfillmentStatus.DELIVERED;

      const isDeliveryTransition =
        isDelivering &&
        (order.status !== OrderStatus.DELIVERED ||
          order.fulfillmentStatus !== FulfillmentStatus.DELIVERED);

      // Both statuses must transition together when shipping.
      if (isShipping) {
        if (
          dto.status !== OrderStatus.SHIPPED ||
          dto.fulfillmentStatus !== FulfillmentStatus.SHIPPED
        ) {
          throw new BadRequestException(
            'Both order and fulfillment statuses must be SHIPPED together',
          );
        }

        if (
          order.status === OrderStatus.SHIPPED ||
          order.fulfillmentStatus === FulfillmentStatus.SHIPPED
        ) {
          throw new BadRequestException('Order has already been shipped');
        }

        // Deduct reserved inventory atomically.
        const orderItems = await tx.orderItem.findMany({
          where: { orderId },
          select: {
            variantId: true,
            quantity: true,
          },
        });

        for (const item of orderItems) {
          await this.inventoryService.deductReservedStock(
            tx,
            item.variantId,
            item.quantity,
          );
        }
      }

      // Both statuses must transition together when delivering.
      if (isDelivering) {
        if (
          dto.status !== OrderStatus.DELIVERED ||
          dto.fulfillmentStatus !== FulfillmentStatus.DELIVERED
        ) {
          throw new BadRequestException(
            'Both order and fulfillment statuses must be DELIVERED together',
          );
        }
      }

      // Update order.
      const updatedOrder = await tx.order.update({
        where: { id: orderId },
        data: {
          ...(dto.status && { status: dto.status }),
          ...(dto.fulfillmentStatus && {
            fulfillmentStatus: dto.fulfillmentStatus,
          }),

          ...(isShipping && {
            shippedAt: order.shippedAt ?? new Date(),
          }),

          ...(isDelivering && {
            deliveredAt: order.deliveredAt ?? new Date(),
          }),
        },
      });

      // Record order status history.
      if (dto.status && dto.status !== order.status) {
        await tx.orderStatusHistory.create({
          data: {
            orderId,
            actorId,
            eventType: OrderStatusEventType.ORDER_STATUS,
            fromStatus: order.status,
            toStatus: dto.status,
            note: dto.note,
          },
        });
      }

      // Record fulfillment status history.
      if (
        dto.fulfillmentStatus &&
        dto.fulfillmentStatus !== order.fulfillmentStatus
      ) {
        await tx.orderStatusHistory.create({
          data: {
            orderId,
            actorId,
            eventType: OrderStatusEventType.FULFILLMENT_STATUS,
            fromStatus: order.fulfillmentStatus,
            toStatus: dto.fulfillmentStatus,
            note: dto.note,
          },
        });
      }

      // Retrieve customer email when shipping or delivering.
      let customerEmail: string | null = null;

      if (isShipping || isDeliveryTransition) {
        const customer = await tx.user.findUnique({
          where: { id: order.userId },
          select: { email: true },
        });

        customerEmail = customer?.email ?? null;
      }

      return {
        updatedOrder,
        customerEmail,
        isDeliveryTransition,
      };
    });

    // Send shipment notification after transaction commits.
    if (
      result.customerEmail &&
      result.updatedOrder.status === OrderStatus.SHIPPED
    ) {
      try {
        await this.emailService.sendShipmentNotificationEmail(
          result.customerEmail,
          result.updatedOrder,
        );
      } catch (error) {
        this.logger.error('Shipment notification failed', error);
      }
    }

    // Send delivery notification after transaction commits.
    if (
      result.customerEmail &&
      result.isDeliveryTransition &&
      result.updatedOrder.status === OrderStatus.DELIVERED
    ) {
      try {
        await this.emailService.sendDeliveryNotificationEmail(
          result.customerEmail,
          result.updatedOrder,
        );
      } catch (error) {
        this.logger.error('Delivery notification failed', error);
      }
    }

    return result.updatedOrder;
  }

  async cancelOrder(userId: string, orderId: string) {
    return this.prisma.$transaction(async (tx) => {
      // Prevent concurrent cancellation requests.
      await tx.$queryRaw`
      SELECT 1
      FROM (
        SELECT pg_advisory_xact_lock(
          hashtextextended(${orderId}, 2)
        )
      ) AS advisory_lock
    `;

      const order = await tx.order.findFirst({
        where: {
          id: orderId,
          userId,
        },
        include: {
          items: true,
        },
      });

      if (!order) {
        throw new NotFoundException('Order not found');
      }

      if (
        order.status !== OrderStatus.PENDING &&
        order.status !== OrderStatus.CONFIRMED
      ) {
        throw new BadRequestException(
          'Only pending or confirmed orders can be cancelled',
        );
      }

      for (const item of order.items) {
        await this.inventoryService.releaseReservedStock(
          tx,
          item.variantId,
          item.quantity,
        );
      }

      const cancelledOrder = await tx.order.update({
        where: { id: orderId },
        data: {
          status: OrderStatus.CANCELLED,
        },
      });

      await tx.orderStatusHistory.create({
        data: {
          orderId,
          actorId: userId,
          eventType: OrderStatusEventType.ORDER_STATUS,
          fromStatus: order.status,
          toStatus: OrderStatus.CANCELLED,
          note: 'Cancelled by customer',
        },
      });

      return cancelledOrder;
    });
  }

  // Request order return
  async requestReturn(
    userId: string,
    orderId: string,
    dto: CreateReturnRequestDto,
  ) {
    return this.prisma.$transaction(async (tx) => {
      // Prevent concurrent return requests.
      await tx.$queryRaw`
      SELECT 1
      FROM (
        SELECT pg_advisory_xact_lock(
          hashtextextended(${orderId}, 2)
        )
      ) AS advisory_lock
    `;

      // Verify order ownership.
      const order = await tx.order.findFirst({
        where: {
          id: orderId,
          userId,
        },
      });

      if (!order) {
        throw new NotFoundException('Order not found');
      }

      // Only delivered orders are eligible for return.
      if (
        order.status !== OrderStatus.DELIVERED ||
        order.fulfillmentStatus !== FulfillmentStatus.DELIVERED
      ) {
        throw new BadRequestException('Only delivered orders can be returned');
      }

      // Update fulfillment status.
      const updatedOrder = await tx.order.update({
        where: { id: orderId },
        data: {
          fulfillmentStatus: FulfillmentStatus.RETURN_REQUESTED,
        },
      });

      // Record return request in audit history.
      await tx.orderStatusHistory.create({
        data: {
          orderId,
          actorId: userId,
          eventType: OrderStatusEventType.FULFILLMENT_STATUS,
          fromStatus: FulfillmentStatus.DELIVERED,
          toStatus: FulfillmentStatus.RETURN_REQUESTED,
          note: dto.reason ?? 'Return requested by customer',
        },
      });

      return updatedOrder;
    });
  }

  // Complete an approved return and restore inventory.
  async completeReturn(orderId: string, actorId: string) {
    return this.prisma.$transaction(async (tx) => {
      // Serialize concurrent return completions.
      await tx.$queryRaw`
      SELECT 1
      FROM (
        SELECT pg_advisory_xact_lock(
          hashtextextended(${orderId}, 2)
        )
      ) AS advisory_lock
    `;

      const order = await tx.order.findUnique({
        where: { id: orderId },
      });

      if (!order) {
        throw new NotFoundException('Order not found');
      }

      if (order.fulfillmentStatus !== FulfillmentStatus.RETURN_REQUESTED) {
        throw new BadRequestException(
          'Order does not have a pending return request',
        );
      }

      // Restore inventory only after return approval/inspection.
      const orderItems = await tx.orderItem.findMany({
        where: { orderId },
        select: {
          variantId: true,
          quantity: true,
        },
      });

      for (const item of orderItems) {
        await this.inventoryService.restoreStock(
          tx,
          item.variantId,
          item.quantity,
        );
      }

      // Mark the return as completed.
      const updatedOrder = await tx.order.update({
        where: { id: orderId },
        data: {
          fulfillmentStatus: FulfillmentStatus.RETURNED,
        },
      });

      // Record the completion in audit history.
      await tx.orderStatusHistory.create({
        data: {
          orderId,
          actorId,
          eventType: OrderStatusEventType.FULFILLMENT_STATUS,
          fromStatus: FulfillmentStatus.RETURN_REQUESTED,
          toStatus: FulfillmentStatus.RETURNED,
          note: 'Return inspected and completed by admin',
        },
      });

      return updatedOrder;
    });
  }

  async updateShipment(orderId: string, dto: UpdateShipmentDto) {
    const result = await this.prisma.$transaction(async (tx) => {
      // Serialize concurrent updates to the same order.
      await tx.$queryRaw`
      SELECT 1
      FROM (
        SELECT pg_advisory_xact_lock(
          hashtextextended(${orderId}, 2)
        )
      ) AS advisory_lock
    `;

      const order = await tx.order.findUnique({
        where: { id: orderId },
      });

      if (!order) {
        throw new NotFoundException('Order not found');
      }

      if (
        order.status !== OrderStatus.SHIPPED ||
        order.fulfillmentStatus !== FulfillmentStatus.SHIPPED
      ) {
        throw new BadRequestException(
          'Shipment details can only be updated for shipped orders',
        );
      }

      const updatedOrder = await tx.order.update({
        where: { id: orderId },
        data: {
          ...(dto.trackingNumber !== undefined && {
            trackingNumber: dto.trackingNumber,
          }),
          ...(dto.carrier !== undefined && {
            carrier: dto.carrier,
          }),
          ...(dto.trackingUrl !== undefined && {
            trackingUrl: dto.trackingUrl,
          }),
          ...(dto.estimatedDeliveryAt !== undefined && {
            estimatedDeliveryAt: new Date(dto.estimatedDeliveryAt),
          }),
        },
      });

      const customer = await tx.user.findUnique({
        where: { id: order.userId },
        select: { email: true },
      });

      return {
        updatedOrder,
        customerEmail: customer?.email ?? null,
      };
    });

    if (result.customerEmail) {
      try {
        await this.emailService.sendShipmentNotificationEmail(
          result.customerEmail,
          result.updatedOrder,
        );
      } catch (error) {
        this.logger.error('Tracking notification failed', error);
      }
    }

    return result.updatedOrder;
  }
}

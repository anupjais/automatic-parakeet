import { Injectable } from '@nestjs/common';

import { OrderStatus, UserRole } from '../generated/prisma/enums.js';
import { PrismaService } from '../database/prisma.service.js';

@Injectable()
export class AdminService {
  constructor(private readonly prisma: PrismaService) {}

  async getDashboard() {
    const [
      totalOrders,
      totalCustomers,
      totalProducts,
      orderStatusGroups,
      orderValuesByCurrency,
      inventoryStats,
      recentOrders,
    ] = await Promise.all([
      this.prisma.order.count(),

      this.prisma.user.count({
        where: {
          role: UserRole.CUSTOMER,
        },
      }),

      this.prisma.product.count({
        where: {
          deletedAt: null,
        },
      }),

      this.prisma.order.groupBy({
        by: ['status'],
        _count: {
          _all: true,
        },
      }),

      this.prisma.order.groupBy({
        by: ['currency'],
        where: {
          status: {
            notIn: [OrderStatus.CANCELLED, OrderStatus.REFUNDED],
          },
        },
        _sum: {
          total: true,
        },
      }),

      this.prisma.$queryRaw<
        {
          totalVariants: bigint;
          lowStockVariants: bigint;
          outOfStockVariants: bigint;
        }[]
      >`
        SELECT
          COUNT(*) AS "totalVariants",
          COUNT(*) FILTER (
            WHERE quantity - reserved_quantity > 0
              AND quantity - reserved_quantity <= low_stock_threshold
          ) AS "lowStockVariants",
          COUNT(*) FILTER (
            WHERE quantity - reserved_quantity <= 0
          ) AS "outOfStockVariants"
        FROM inventory
      `,

      this.prisma.order.findMany({
        take: 10,
        orderBy: {
          createdAt: 'desc',
        },
        select: {
          id: true,
          orderNumber: true,
          status: true,
          total: true,
          currency: true,
          createdAt: true,
          user: {
            select: {
              name: true,
              email: true,
            },
          },
        },
      }),
    ]);

    const ordersByStatus = Object.values(OrderStatus).reduce<
      Record<OrderStatus, number>
    >(
      (result, status) => {
        result[status] = 0;
        return result;
      },
      {} as Record<OrderStatus, number>,
    );

    for (const group of orderStatusGroups) {
      ordersByStatus[group.status] = group._count._all;
    }

    const inventory = inventoryStats[0];

    return {
      overview: {
        totalOrders,
        totalCustomers,
        totalProducts,
        eligibleOrderValueByCurrency: orderValuesByCurrency.map((item) => ({
          currency: item.currency,
          amount: item._sum.total?.toString() ?? '0.00',
        })),
      },

      orders: ordersByStatus,

      inventory: {
        totalVariants: Number(inventory?.totalVariants ?? 0n),
        lowStockVariants: Number(inventory?.lowStockVariants ?? 0n),
        outOfStockVariants: Number(inventory?.outOfStockVariants ?? 0n),
      },

      recentOrders: recentOrders.map((order) => ({
        ...order,
        total: order.total.toString(),
      })),

      generatedAt: new Date().toISOString(),
    };
  }
}

import { AdminService } from './admin.service.js';
import { PrismaService } from '../database/prisma.service.js';
import { OrderStatus, UserRole } from '../generated/prisma/enums.js';

describe('AdminService', () => {
  let service: AdminService;

  const prismaMock = {
    order: {
      count: vi.fn(),
      groupBy: vi.fn(),
      findMany: vi.fn(),
    },
    user: {
      count: vi.fn(),
    },
    product: {
      count: vi.fn(),
    },
    $queryRaw: vi.fn(),
  };

  beforeEach(() => {
    vi.clearAllMocks();

    service = new AdminService(prismaMock as unknown as PrismaService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('getDashboard', () => {
    beforeEach(() => {
      prismaMock.order.count.mockResolvedValue(12);
      prismaMock.user.count.mockResolvedValue(8);
      prismaMock.product.count.mockResolvedValue(15);

      prismaMock.order.groupBy
        .mockResolvedValueOnce([
          { status: OrderStatus.PENDING, _count: { _all: 2 } },
          { status: OrderStatus.CONFIRMED, _count: { _all: 2 } },
          { status: OrderStatus.PROCESSING, _count: { _all: 2 } },
          { status: OrderStatus.SHIPPED, _count: { _all: 2 } },
          { status: OrderStatus.DELIVERED, _count: { _all: 2 } },
          { status: OrderStatus.CANCELLED, _count: { _all: 1 } },
          { status: OrderStatus.REFUNDED, _count: { _all: 1 } },
        ])
        .mockResolvedValueOnce([
          {
            currency: 'INR',
            _sum: { total: '12000.00' },
          },
          {
            currency: 'USD',
            _sum: { total: '100.00' },
          },
        ]);

      prismaMock.$queryRaw.mockResolvedValue([
        {
          totalVariants: 20n,
          lowStockVariants: 4n,
          outOfStockVariants: 2n,
        },
      ]);

      prismaMock.order.findMany.mockResolvedValue([
        {
          id: 'order-1',
          orderNumber: 'ORD-001',
          status: OrderStatus.PENDING,
          total: { toString: () => '1500.00' },
          currency: 'INR',
          createdAt: new Date('2026-11-30T10:00:00.000Z'),
          user: {
            name: 'Test Customer',
            email: 'customer@example.com',
          },
        },
      ]);
    });

    it('should return dashboard overview and analytics', async () => {
      const result = await service.getDashboard();

      expect(result.overview).toEqual({
        totalOrders: 12,
        totalCustomers: 8,
        totalProducts: 15,
        eligibleOrderValueByCurrency: [
          { currency: 'INR', amount: '12000.00' },
          { currency: 'USD', amount: '100.00' },
        ],
      });

      expect(result.orders).toEqual({
        PENDING: 2,
        CONFIRMED: 2,
        PROCESSING: 2,
        SHIPPED: 2,
        DELIVERED: 2,
        CANCELLED: 1,
        REFUNDED: 1,
      });

      expect(result.inventory).toEqual({
        totalVariants: 20,
        lowStockVariants: 4,
        outOfStockVariants: 2,
      });

      expect(result.recentOrders).toHaveLength(1);
      expect(result.recentOrders[0].total).toBe('1500.00');
      expect(result.generatedAt).toBeDefined();
    });

    it('should count only CUSTOMER accounts', async () => {
      await service.getDashboard();

      expect(prismaMock.user.count).toHaveBeenCalledWith({
        where: {
          role: UserRole.CUSTOMER,
        },
      });
    });

    it('should exclude soft-deleted products', async () => {
      await service.getDashboard();

      expect(prismaMock.product.count).toHaveBeenCalledWith({
        where: {
          deletedAt: null,
        },
      });
    });

    it('should exclude cancelled and refunded orders from eligible order value', async () => {
      await service.getDashboard();

      expect(prismaMock.order.groupBy).toHaveBeenNthCalledWith(
        2,
        expect.objectContaining({
          by: ['currency'],
          where: {
            status: {
              notIn: [OrderStatus.CANCELLED, OrderStatus.REFUNDED],
            },
          },
        }),
      );
    });

    it('should return zero inventory counts when no inventory records exist', async () => {
      prismaMock.$queryRaw.mockResolvedValueOnce([]);

      const result = await service.getDashboard();

      expect(result.inventory).toEqual({
        totalVariants: 0,
        lowStockVariants: 0,
        outOfStockVariants: 0,
      });
    });

    it('should return zero for order statuses without matching orders', async () => {
      prismaMock.order.groupBy
        .mockReset()
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([]);

      const result = await service.getDashboard();

      for (const status of Object.values(OrderStatus)) {
        expect(result.orders[status]).toBe(0);
      }

      expect(result.overview.eligibleOrderValueByCurrency).toEqual([]);
    });
  });
});

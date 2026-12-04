import { describe, it, expect, vi, beforeEach } from 'vitest';
import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';

import { CustomersService } from './customers.service.js';
import { PrismaService } from '../database/prisma.service.js';

describe('CustomersService', () => {
  let service: CustomersService;

  const mockPrismaService = {
    user: {
      findUnique: vi.fn(),
      findFirst: vi.fn(),
      findMany: vi.fn(),
      count: vi.fn(),
      update: vi.fn(),
    },
    $transaction: vi.fn(),
  };

  beforeEach(async () => {
    vi.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CustomersService,
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
      ],
    }).compile();

    service = module.get<CustomersService>(CustomersService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('getProfile', () => {
    it('should return customer profile', async () => {
      const customer = {
        id: 'customer-id',
        name: 'Anup Kumar',
        email: 'anup@example.com',
        role: 'CUSTOMER',
        status: 'ACTIVE',
        emailVerifiedAt: new Date(),
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      mockPrismaService.user.findUnique.mockResolvedValue(customer);

      await expect(service.getProfile('customer-id')).resolves.toEqual(
        customer,
      );

      expect(mockPrismaService.user.findUnique).toHaveBeenCalledWith({
        where: { id: 'customer-id' },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          status: true,
          emailVerifiedAt: true,
          createdAt: true,
          updatedAt: true,
        },
      });

      expect(customer).not.toHaveProperty('passwordHash');
    });

    it('should throw NotFoundException when customer does not exist', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue(null);

      await expect(service.getProfile('customer-id')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('updateProfile', () => {
    it('should update customer name', async () => {
      const updatedCustomer = {
        id: 'customer-id',
        name: 'Updated Name',
        email: 'anup@example.com',
        role: 'CUSTOMER',
        status: 'ACTIVE',
        emailVerifiedAt: new Date(),
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      mockPrismaService.user.findUnique.mockResolvedValue({
        id: 'customer-id',
      });

      mockPrismaService.user.update.mockResolvedValue(updatedCustomer);

      await expect(
        service.updateProfile('customer-id', {
          name: 'Updated Name',
        }),
      ).resolves.toEqual(updatedCustomer);

      expect(mockPrismaService.user.update).toHaveBeenCalledWith({
        where: { id: 'customer-id' },
        data: { name: 'Updated Name' },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          status: true,
          emailVerifiedAt: true,
          createdAt: true,
          updatedAt: true,
        },
      });

      expect(updatedCustomer).not.toHaveProperty('passwordHash');
    });

    it('should throw NotFoundException when customer does not exist', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue(null);

      await expect(
        service.updateProfile('customer-id', {
          name: 'Updated Name',
        }),
      ).rejects.toThrow(NotFoundException);

      expect(mockPrismaService.user.update).not.toHaveBeenCalled();
    });
  });

  describe('getAdminCustomers', () => {
    it('should return paginated customers', async () => {
      const customers = [
        {
          id: 'customer-id',
          name: 'Anup Kumar',
          email: 'anup@example.com',
          role: 'CUSTOMER',
          status: 'ACTIVE',
          emailVerifiedAt: new Date(),
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ];

      mockPrismaService.user.findMany.mockResolvedValue(customers);
      mockPrismaService.user.count.mockResolvedValue(1);

      mockPrismaService.$transaction.mockImplementation(
        (queries: Promise<unknown>[]) => Promise.all(queries),
      );

      await expect(
        service.getAdminCustomers({
          page: 1,
          limit: 20,
        }),
      ).resolves.toEqual({
        data: customers,
        pagination: {
          page: 1,
          limit: 20,
          total: 1,
          totalPages: 1,
        },
      });
    });

    it('should apply search and status filters', async () => {
      mockPrismaService.user.findMany.mockResolvedValue([]);
      mockPrismaService.user.count.mockResolvedValue(0);

      mockPrismaService.$transaction.mockImplementation(
        (queries: Promise<unknown>[]) => Promise.all(queries),
      );

      await service.getAdminCustomers({
        page: 1,
        limit: 20,
        search: 'Anup',
        status: 'ACTIVE',
      });

      expect(mockPrismaService.user.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            role: 'CUSTOMER',
            status: 'ACTIVE',
            OR: [
              { name: { contains: 'Anup', mode: 'insensitive' } },
              { email: { contains: 'Anup', mode: 'insensitive' } },
            ],
          }),
        }),
      );
    });
  });

  describe('updateCustomerStatus', () => {
    it('should update customer status', async () => {
      const customer = {
        id: 'customer-id',
        name: 'Anup Kumar',
        email: 'anup@example.com',
        role: 'CUSTOMER',
        status: 'SUSPENDED',
        emailVerifiedAt: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      mockPrismaService.user.findFirst.mockResolvedValue({
        id: customer.id,
      });

      mockPrismaService.user.update.mockResolvedValue(customer);

      await expect(
        service.updateCustomerStatus('customer-id', {
          status: 'SUSPENDED',
        }),
      ).resolves.toEqual(customer);

      expect(mockPrismaService.user.findFirst).toHaveBeenCalled();
      expect(mockPrismaService.user.update).toHaveBeenCalled();
    });
  });
});

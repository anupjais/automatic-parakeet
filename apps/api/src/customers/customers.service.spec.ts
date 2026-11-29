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
      update: vi.fn(),
    },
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
});

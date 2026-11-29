import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';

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
    it('should return authenticated customer profile', async () => {
      const profile = {
        id: 'customer-id',
        name: 'Anup Kumar',
        email: 'anup@example.com',
        role: 'CUSTOMER',
        status: 'ACTIVE',
        emailVerifiedAt: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      mockPrismaService.user.findUnique.mockResolvedValue(profile);

      await expect(service.getProfile('customer-id')).resolves.toEqual(profile);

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
      const updatedProfile = {
        id: 'customer-id',
        name: 'Updated Name',
        email: 'anup@example.com',
        role: 'CUSTOMER',
        status: 'ACTIVE',
        emailVerifiedAt: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      mockPrismaService.user.findUnique.mockResolvedValue({
        id: 'customer-id',
      });
      mockPrismaService.user.update.mockResolvedValue(updatedProfile);

      await expect(
        service.updateProfile('customer-id', { name: 'Updated Name' }),
      ).resolves.toEqual(updatedProfile);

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
    });

    it('should throw NotFoundException when customer does not exist', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue(null);

      await expect(
        service.updateProfile('customer-id', { name: 'Updated Name' }),
      ).rejects.toThrow(NotFoundException);

      expect(mockPrismaService.user.update).not.toHaveBeenCalled();
    });

    it('should throw BadRequestException when no profile fields are provided', async () => {
      await expect(service.updateProfile('customer-id', {})).rejects.toThrow(
        BadRequestException,
      );

      expect(mockPrismaService.user.findUnique).not.toHaveBeenCalled();
      expect(mockPrismaService.user.update).not.toHaveBeenCalled();
    });
  });
});

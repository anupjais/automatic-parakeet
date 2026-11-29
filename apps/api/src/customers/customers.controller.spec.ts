import { Test, TestingModule } from '@nestjs/testing';
import { describe, it, expect, beforeEach, vi } from 'vitest';

import { CustomersController } from './customers.controller.js';
import { CustomersService } from './customers.service.js';

import { UserRole } from '../generated/prisma/enums.js';
import type { AuthenticatedUser } from '../common/interfaces/authenticated-user.interface.js';

describe('CustomersController', () => {
  let controller: CustomersController;

  const mockCustomersService = {
    getProfile: vi.fn(),
    updateProfile: vi.fn(),
  };

  beforeEach(async () => {
    vi.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      controllers: [CustomersController],
      providers: [
        {
          provide: CustomersService,
          useValue: mockCustomersService,
        },
      ],
    }).compile();

    controller = module.get<CustomersController>(CustomersController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('getProfile', () => {
    it('should return authenticated customer profile', async () => {
      const user: AuthenticatedUser = {
        id: 'customer-id',
        name: 'Anup Kumar',
        email: 'anup@example.com',
        role: UserRole.CUSTOMER,
      };

      const profile = {
        ...user,
        status: 'ACTIVE',
        emailVerifiedAt: new Date(),
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      mockCustomersService.getProfile.mockResolvedValue(profile);

      await expect(controller.getProfile(user)).resolves.toEqual(profile);

      expect(mockCustomersService.getProfile).toHaveBeenCalledWith(
        'customer-id',
      );
    });
  });

  describe('updateProfile', () => {
    it('should update authenticated customer profile', async () => {
      const user: AuthenticatedUser = {
        id: 'customer-id',
        name: 'Anup Kumar',
        email: 'anup@example.com',
        role: UserRole.CUSTOMER,
      };

      const dto = {
        name: 'Updated Name',
      };

      const updatedProfile = {
        ...user,
        name: dto.name,
        status: 'ACTIVE',
        emailVerifiedAt: new Date(),
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      mockCustomersService.updateProfile.mockResolvedValue(updatedProfile);

      await expect(controller.updateProfile(user, dto)).resolves.toEqual(
        updatedProfile,
      );

      expect(mockCustomersService.updateProfile).toHaveBeenCalledWith(
        'customer-id',
        dto,
      );
    });
  });
});

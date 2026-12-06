import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { PrismaService } from '../database/prisma.service.js';

import { CreateAddressDto } from './dto/create-address.dto.js';
import { UpdateAddressDto } from './dto/update-address.dto.js';
import type { Prisma } from '../generated/prisma/client.js';

@Injectable()
export class AddressService {
  constructor(private readonly prisma: PrismaService) {}

  // Serialize address mutations for the same customer
  private async lockUserAddresses(
    tx: Prisma.TransactionClient,
    userId: string,
  ): Promise<void> {
    await tx.$queryRaw`
      SELECT 1
      FROM (
        SELECT pg_advisory_xact_lock(
          hashtextextended(${userId}, 0)
        )
      ) AS advisory_lock
    `;
  }

  // Create customer address
  async createAddress(userId: string, dto: CreateAddressDto) {
    return this.prisma.$transaction(async (tx) => {
      await this.lockUserAddresses(tx, userId);

      const addressCount = await tx.address.count({
        where: { userId },
      });

      const isDefault = addressCount === 0 || dto.isDefault === true;

      if (isDefault) {
        await tx.address.updateMany({
          where: { userId, isDefault: true },
          data: { isDefault: false },
        });
      }

      return tx.address.create({
        data: {
          userId,
          fullName: dto.fullName,
          phone: dto.phone,
          addressLine1: dto.addressLine1,
          addressLine2: dto.addressLine2,
          city: dto.city,
          state: dto.state,
          postalCode: dto.postalCode,
          country: dto.country,
          isDefault,
        },
      });
    });
  }

  // Get all customer addresses
  async getAddresses(userId: string) {
    return this.prisma.address.findMany({
      where: { userId },
      orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }],
    });
  }

  // Get address by ID
  async getAddressById(userId: string, addressId: string) {
    const address = await this.prisma.address.findFirst({
      where: { id: addressId, userId },
    });

    if (!address) {
      throw new NotFoundException('Address not found');
    }

    return address;
  }

  // Update customer address
  async updateAddress(
    userId: string,
    addressId: string,
    dto: UpdateAddressDto,
  ) {
    return this.prisma.$transaction(async (tx) => {
      await this.lockUserAddresses(tx, userId);

      const existingAddress = await tx.address.findFirst({
        where: { id: addressId, userId },
      });

      if (!existingAddress) {
        throw new NotFoundException('Address not found');
      }

      const { isDefault, ...addressData } = dto;

      if (isDefault === true && !existingAddress.isDefault) {
        await tx.address.updateMany({
          where: {
            userId,
            isDefault: true,
          },
          data: {
            isDefault: false,
          },
        });
      }

      if (isDefault === false && existingAddress.isDefault) {
        const nextAddress = await tx.address.findFirst({
          where: {
            userId,
            id: { not: addressId },
          },
          orderBy: {
            createdAt: 'asc',
          },
        });

        if (!nextAddress) {
          throw new BadRequestException(
            'At least one default address must be maintained',
          );
        }

        await tx.address.update({
          where: { id: nextAddress.id },
          data: { isDefault: true },
        });
      }

      return tx.address.update({
        where: { id: addressId },
        data: {
          ...addressData,
          ...(isDefault !== undefined ? { isDefault } : {}),
        },
      });
    });
  }

  // Delete customer address
  async deleteAddress(userId: string, addressId: string) {
    return this.prisma.$transaction(async (tx) => {
      await this.lockUserAddresses(tx, userId);

      const address = await tx.address.findFirst({
        where: { id: addressId, userId },
      });

      if (!address) {
        throw new NotFoundException('Address not found');
      }

      await tx.address.delete({
        where: { id: addressId },
      });

      if (address.isDefault) {
        const nextAddress = await tx.address.findFirst({
          where: { userId },
          orderBy: { createdAt: 'asc' },
        });

        if (nextAddress) {
          await tx.address.update({
            where: { id: nextAddress.id },
            data: { isDefault: true },
          });
        }
      }

      return { message: 'Address deleted successfully' };
    });
  }

  // Set default customer address
  async setDefaultAddress(userId: string, addressId: string) {
    return this.prisma.$transaction(async (tx) => {
      await this.lockUserAddresses(tx, userId);

      const address = await tx.address.findFirst({
        where: { id: addressId, userId },
      });

      if (!address) {
        throw new NotFoundException('Address not found');
      }

      if (address.isDefault) {
        return address;
      }

      await tx.address.updateMany({
        where: { userId, isDefault: true },
        data: { isDefault: false },
      });

      return tx.address.update({
        where: { id: addressId },
        data: { isDefault: true },
      });
    });
  }
}

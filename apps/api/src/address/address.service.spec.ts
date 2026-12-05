import { BadRequestException, NotFoundException } from '@nestjs/common';

import { AddressService } from './address.service.js';
import { PrismaService } from '../database/prisma.service.js';

describe('AddressService', () => {
  let service: AddressService;

  const userId = 'user-uuid-123';
  const addressId = 'address-uuid-123';
  const secondAddressId = 'address-uuid-456';

  const address = {
    id: addressId,
    userId,
    fullName: 'Test Customer',
    phone: '+919876543210',
    addressLine1: 'Flat 402, Green Residency',
    addressLine2: null,
    city: 'Pune',
    state: 'Maharashtra',
    postalCode: '411001',
    country: 'India',
    isDefault: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const secondAddress = {
    ...address,
    id: secondAddressId,
    isDefault: false,
  };

  const txMock = {
    $queryRaw: vi.fn().mockResolvedValue([]),

    address: {
      count: vi.fn(),
      create: vi.fn(),
      findMany: vi.fn(),
      findFirst: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
      delete: vi.fn(),
    },
  };

  const prismaMock = {
    $transaction: vi.fn(
      async (callback: (tx: typeof txMock) => Promise<unknown>) =>
        callback(txMock),
    ),

    address: {
      findMany: vi.fn(),
      findFirst: vi.fn(),
    },
  };

  beforeEach(() => {
    vi.resetAllMocks();

    txMock.$queryRaw.mockResolvedValue([]);

    prismaMock.$transaction.mockImplementation(async (callback) =>
      callback(txMock),
    );

    service = new AddressService(prismaMock as unknown as PrismaService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  // Create address

  it('should create the first address as default', async () => {
    txMock.address.count.mockResolvedValue(0);
    txMock.address.updateMany.mockResolvedValue({ count: 0 });
    txMock.address.create.mockResolvedValue(address);

    const result = await service.createAddress(userId, {
      fullName: 'Test Customer',
      phone: '+919876543210',
      addressLine1: 'Flat 402, Green Residency',
      city: 'Pune',
      state: 'Maharashtra',
      postalCode: '411001',
      country: 'India',
    });

    expect(result).toEqual(address);

    expect(txMock.address.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        userId,
        isDefault: true,
      }),
    });
  });

  it('should preserve the existing default when creating another address', async () => {
    txMock.address.count.mockResolvedValue(1);
    txMock.address.create.mockResolvedValue(secondAddress);

    await service.createAddress(userId, {
      fullName: 'Test Customer',
      phone: '+919876543210',
      addressLine1: 'Another Street',
      city: 'Pune',
      state: 'Maharashtra',
      postalCode: '411002',
      country: 'India',
    });

    expect(txMock.address.updateMany).not.toHaveBeenCalled();

    expect(txMock.address.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        userId,
        isDefault: false,
      }),
    });
  });

  it('should replace the existing default when creating a default address', async () => {
    txMock.address.count.mockResolvedValue(1);
    txMock.address.updateMany.mockResolvedValue({ count: 1 });
    txMock.address.create.mockResolvedValue({
      ...secondAddress,
      isDefault: true,
    });

    await service.createAddress(userId, {
      fullName: 'Test Customer',
      phone: '+919876543210',
      addressLine1: 'Another Street',
      city: 'Pune',
      state: 'Maharashtra',
      postalCode: '411002',
      country: 'India',
      isDefault: true,
    });

    expect(txMock.address.updateMany).toHaveBeenCalledWith({
      where: { userId, isDefault: true },
      data: { isDefault: false },
    });
  });

  it('should acquire a user-level advisory lock before creating an address', async () => {
    txMock.address.count.mockResolvedValue(0);
    txMock.address.updateMany.mockResolvedValue({ count: 0 });
    txMock.address.create.mockResolvedValue(address);

    await service.createAddress(userId, {
      fullName: 'Test Customer',
      phone: '+919876543210',
      addressLine1: 'Flat 402, Green Residency',
      city: 'Pune',
      state: 'Maharashtra',
      postalCode: '411001',
      country: 'India',
    });

    expect(txMock.$queryRaw).toHaveBeenCalledTimes(1);
    expect(txMock.address.count).toHaveBeenCalledTimes(1);

    expect(txMock.$queryRaw.mock.invocationCallOrder[0]).toBeLessThan(
      txMock.address.count.mock.invocationCallOrder[0],
    );
  });
  // Retrieve addresses

  it('should retrieve all customer addresses', async () => {
    prismaMock.address.findMany.mockResolvedValue([address, secondAddress]);

    const result = await service.getAddresses(userId);

    expect(result).toEqual([address, secondAddress]);

    expect(prismaMock.address.findMany).toHaveBeenCalledWith({
      where: { userId },
      orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }],
    });
  });

  it('should retrieve an address by ID', async () => {
    prismaMock.address.findFirst.mockResolvedValue(address);

    const result = await service.getAddressById(userId, addressId);

    expect(result).toEqual(address);

    expect(prismaMock.address.findFirst).toHaveBeenCalledWith({
      where: { id: addressId, userId },
    });
  });

  it('should reject retrieval of an address belonging to another user', async () => {
    prismaMock.address.findFirst.mockResolvedValue(null);

    await expect(service.getAddressById(userId, addressId)).rejects.toThrow(
      NotFoundException,
    );
  });

  // Update address

  it('should update an address', async () => {
    txMock.address.findFirst.mockResolvedValue(address);
    txMock.address.update.mockResolvedValue({
      ...address,
      city: 'Mumbai',
    });

    const result = await service.updateAddress(userId, addressId, {
      city: 'Mumbai',
    });

    expect(result.city).toBe('Mumbai');
  });

  it('should reject removing the only default address', async () => {
    txMock.address.findFirst
      .mockResolvedValueOnce(address)
      .mockResolvedValueOnce(null);

    await expect(
      service.updateAddress(userId, addressId, {
        isDefault: false,
      }),
    ).rejects.toThrow(BadRequestException);

    expect(txMock.address.update).not.toHaveBeenCalled();
  });

  it('should make an existing non-default address the default', async () => {
    txMock.address.findFirst.mockResolvedValue(secondAddress);
    txMock.address.updateMany.mockResolvedValue({ count: 1 });
    txMock.address.update.mockResolvedValue({
      ...secondAddress,
      isDefault: true,
    });

    const result = await service.updateAddress(userId, secondAddressId, {
      isDefault: true,
    });

    expect(result.isDefault).toBe(true);

    expect(txMock.address.updateMany).toHaveBeenCalledWith({
      where: { userId, isDefault: true },
      data: { isDefault: false },
    });

    expect(txMock.address.update).toHaveBeenCalledWith({
      where: { id: secondAddressId },
      data: { isDefault: true },
    });
  });

  it('should update address details without changing its default status', async () => {
    txMock.address.findFirst.mockResolvedValue(secondAddress);
    txMock.address.update.mockResolvedValue({
      ...secondAddress,
      city: 'Mumbai',
    });

    const result = await service.updateAddress(userId, secondAddressId, {
      city: 'Mumbai',
    });

    expect(result.city).toBe('Mumbai');
    expect(result.isDefault).toBe(false);

    expect(txMock.address.updateMany).not.toHaveBeenCalled();

    expect(txMock.address.update).toHaveBeenCalledWith({
      where: { id: secondAddressId },
      data: { city: 'Mumbai' },
    });
  });

  it('should throw NotFoundException when updating a nonexistent address', async () => {
    txMock.address.findFirst.mockResolvedValue(null);

    await expect(
      service.updateAddress(userId, 'nonexistent-address-id', {
        city: 'Mumbai',
      }),
    ).rejects.toThrow(NotFoundException);

    expect(txMock.address.update).not.toHaveBeenCalled();
  });

  // Set default address

  it('should set another address as default', async () => {
    txMock.address.findFirst.mockResolvedValue(secondAddress);
    txMock.address.updateMany.mockResolvedValue({ count: 1 });
    txMock.address.update.mockResolvedValue({
      ...secondAddress,
      isDefault: true,
    });

    const result = await service.setDefaultAddress(userId, secondAddressId);

    expect(result.isDefault).toBe(true);

    expect(txMock.address.updateMany).toHaveBeenCalledWith({
      where: { userId, isDefault: true },
      data: { isDefault: false },
    });
  });

  it('should not update anything when the address is already the default', async () => {
    txMock.address.findFirst.mockResolvedValue(address);

    const result = await service.setDefaultAddress(userId, addressId);

    expect(result).toEqual(address);
    expect(txMock.address.updateMany).not.toHaveBeenCalled();
    expect(txMock.address.update).not.toHaveBeenCalled();
  });

  it('should throw NotFoundException when setting a nonexistent address as default', async () => {
    txMock.address.findFirst.mockResolvedValue(null);

    await expect(
      service.setDefaultAddress(userId, 'nonexistent-address-id'),
    ).rejects.toThrow(NotFoundException);

    expect(txMock.address.updateMany).not.toHaveBeenCalled();
    expect(txMock.address.update).not.toHaveBeenCalled();
  });

  // Delete address

  it('should delete a default address and promote another address', async () => {
    txMock.address.findFirst
      .mockResolvedValueOnce(address)
      .mockResolvedValueOnce(secondAddress);

    txMock.address.delete.mockResolvedValue(address);
    txMock.address.update.mockResolvedValue({
      ...secondAddress,
      isDefault: true,
    });

    const result = await service.deleteAddress(userId, addressId);

    expect(result).toEqual({
      message: 'Address deleted successfully',
    });

    expect(txMock.address.delete).toHaveBeenCalledWith({
      where: { id: addressId },
    });

    expect(txMock.address.update).toHaveBeenCalledWith({
      where: { id: secondAddressId },
      data: { isDefault: true },
    });
  });

  it('should reject deleting a nonexistent address', async () => {
    txMock.address.findFirst.mockResolvedValue(null);

    await expect(service.deleteAddress(userId, addressId)).rejects.toThrow(
      NotFoundException,
    );

    expect(txMock.address.delete).not.toHaveBeenCalled();
  });

  it('should delete a non-default address without promoting another address', async () => {
    txMock.address.findFirst.mockResolvedValue(secondAddress);
    txMock.address.delete.mockResolvedValue(secondAddress);

    const result = await service.deleteAddress(userId, secondAddressId);

    expect(result).toEqual({
      message: 'Address deleted successfully',
    });
    expect(txMock.address.delete).toHaveBeenCalledWith({
      where: { id: secondAddressId },
    });
    expect(txMock.address.update).not.toHaveBeenCalled();
  });

  it('should delete the only default address without promoting another address', async () => {
    txMock.address.findFirst
      .mockResolvedValueOnce(address)
      .mockResolvedValueOnce(null);
    txMock.address.findMany.mockResolvedValue([]);

    const result = await service.deleteAddress(userId, addressId);

    expect(result).toEqual({
      message: 'Address deleted successfully',
    });

    expect(txMock.address.delete).toHaveBeenCalledWith({
      where: { id: addressId },
    });

    expect(txMock.address.update).not.toHaveBeenCalled();
  });

  it('should reject deleting an address belonging to another user', async () => {
    txMock.address.findFirst.mockResolvedValue(null);

    await expect(
      service.deleteAddress('another-user-id', addressId),
    ).rejects.toThrow(NotFoundException);

    expect(txMock.address.delete).not.toHaveBeenCalled();
  });
});

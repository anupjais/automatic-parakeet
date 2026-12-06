import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';

import {
  GetAdminInventoryQueryDto,
  InventoryStockStatus,
} from './get-admin-inventory-query.dto.js';

describe('GetAdminInventoryQueryDto', () => {
  it('should apply default pagination values', () => {
    const dto = plainToInstance(GetAdminInventoryQueryDto, {});

    expect(dto.page).toBe(1);
    expect(dto.limit).toBe(20);
  });

  it('should accept valid query parameters', async () => {
    const dto = plainToInstance(GetAdminInventoryQueryDto, {
      page: '2',
      limit: '50',
      search: 'laptop',
      stockStatus: InventoryStockStatus.IN_STOCK,
      isActive: 'true',
    });

    expect(await validate(dto)).toHaveLength(0);
    expect(dto.page).toBe(2);
    expect(dto.limit).toBe(50);
    expect(dto.isActive).toBe(true);
  });

  it('should transform numeric pagination values', () => {
    const dto = plainToInstance(GetAdminInventoryQueryDto, {
      page: '3',
      limit: '25',
    });

    expect(dto.page).toBe(3);
    expect(dto.limit).toBe(25);
  });

  it.each([
    InventoryStockStatus.IN_STOCK,
    InventoryStockStatus.LOW_STOCK,
    InventoryStockStatus.OUT_OF_STOCK,
  ])('should accept stock status %s', async (stockStatus) => {
    const dto = plainToInstance(GetAdminInventoryQueryDto, {
      stockStatus,
    });

    expect(await validate(dto)).toHaveLength(0);
  });

  it('should reject an invalid stock status', async () => {
    const dto = plainToInstance(GetAdminInventoryQueryDto, {
      stockStatus: 'INVALID',
    });

    const errors = await validate(dto);

    expect(errors.some((error) => error.property === 'stockStatus')).toBe(true);
  });

  it.each([
    ['page', '0'],
    ['page', '-1'],
    ['page', '1.5'],
    ['limit', '0'],
    ['limit', '101'],
    ['limit', '1.5'],
  ])('should reject invalid %s value %s', async (field, value) => {
    const dto = plainToInstance(GetAdminInventoryQueryDto, {
      [field]: value,
    });

    const errors = await validate(dto);

    expect(errors.some((error) => error.property === field)).toBe(true);
  });

  it('should reject a non-numeric page', async () => {
    const dto = plainToInstance(GetAdminInventoryQueryDto, {
      page: 'invalid',
    });

    expect(await validate(dto)).not.toHaveLength(0);
  });

  it('should reject a search term longer than 100 characters', async () => {
    const dto = plainToInstance(GetAdminInventoryQueryDto, {
      search: 'a'.repeat(101),
    });

    const errors = await validate(dto);

    expect(errors.some((error) => error.property === 'search')).toBe(true);
  });

  it('should accept a search term of exactly 100 characters', async () => {
    const dto = plainToInstance(GetAdminInventoryQueryDto, {
      search: 'a'.repeat(100),
    });

    expect(await validate(dto)).toHaveLength(0);
  });

  it.each(['true', 'false'])(
    'should transform isActive value %s',
    async (value) => {
      const dto = plainToInstance(GetAdminInventoryQueryDto, {
        isActive: value,
      });

      expect(dto.isActive).toBe(value === 'true');
      expect(await validate(dto)).toHaveLength(0);
    },
  );

  it('should reject an invalid boolean value', async () => {
    const dto = plainToInstance(GetAdminInventoryQueryDto, {
      isActive: 'yes',
    });

    const errors = await validate(dto);

    expect(errors.some((error) => error.property === 'isActive')).toBe(true);
  });

  it('should accept omitted optional fields', async () => {
    const dto = plainToInstance(GetAdminInventoryQueryDto, {});

    expect(await validate(dto)).toHaveLength(0);
  });
});

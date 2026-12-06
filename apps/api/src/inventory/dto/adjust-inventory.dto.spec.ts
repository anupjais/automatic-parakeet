import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';

import {
  AdjustInventoryDto,
  InventoryAdjustmentType,
} from './adjust-inventory.dto.js';

describe('AdjustInventoryDto', () => {
  const validDto = {
    type: InventoryAdjustmentType.ADD,
    quantity: 10,
    reason: 'Stock replenishment',
  };

  it('should accept valid inventory adjustment data', async () => {
    const dto = plainToInstance(AdjustInventoryDto, validDto);

    const errors = await validate(dto);

    expect(errors).toHaveLength(0);
  });

  it.each([InventoryAdjustmentType.ADD, InventoryAdjustmentType.REMOVE])(
    'should accept adjustment type %s',
    async (type) => {
      const dto = plainToInstance(AdjustInventoryDto, {
        ...validDto,
        type,
      });

      expect(await validate(dto)).toHaveLength(0);
    },
  );

  it('should reject an invalid adjustment type', async () => {
    const dto = plainToInstance(AdjustInventoryDto, {
      ...validDto,
      type: 'INVALID',
    });

    const errors = await validate(dto);

    expect(errors.some((error) => error.property === 'type')).toBe(true);
  });

  it.each([0, -1, 1.5, 1000001])(
    'should reject invalid quantity %s',
    async (quantity) => {
      const dto = plainToInstance(AdjustInventoryDto, {
        ...validDto,
        quantity,
      });

      const errors = await validate(dto);

      expect(errors.some((error) => error.property === 'quantity')).toBe(true);
    },
  );

  it.each([1, 1000000])(
    'should accept quantity boundary %s',
    async (quantity) => {
      const dto = plainToInstance(AdjustInventoryDto, {
        ...validDto,
        quantity,
      });

      expect(await validate(dto)).toHaveLength(0);
    },
  );

  it('should reject a string quantity', async () => {
    const dto = plainToInstance(AdjustInventoryDto, {
      ...validDto,
      quantity: '10',
    });

    const errors = await validate(dto);

    expect(errors.some((error) => error.property === 'quantity')).toBe(true);
  });

  it.each(['', 123, null])(
    'should reject an invalid reason: %s',
    async (reason) => {
      const dto = plainToInstance(AdjustInventoryDto, {
        ...validDto,
        reason,
      });

      const errors = await validate(dto);

      expect(errors.some((error) => error.property === 'reason')).toBe(true);
    },
  );

  it('should reject a reason longer than 500 characters', async () => {
    const dto = plainToInstance(AdjustInventoryDto, {
      ...validDto,
      reason: 'a'.repeat(501),
    });

    const errors = await validate(dto);

    expect(errors.some((error) => error.property === 'reason')).toBe(true);
  });

  it('should accept a reason containing exactly 500 characters', async () => {
    const dto = plainToInstance(AdjustInventoryDto, {
      ...validDto,
      reason: 'a'.repeat(500),
    });

    expect(await validate(dto)).toHaveLength(0);
  });
});

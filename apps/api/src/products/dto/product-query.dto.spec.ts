import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';

import { ProductQueryDto } from './product-query.dto.js';

describe('ProductQueryDto', () => {
  const transformAndValidate = async (query: Record<string, unknown>) => {
    const dto = plainToInstance(ProductQueryDto, query);
    const errors = await validate(dto);

    return { dto, errors };
  };

  it('should apply default pagination and sorting', async () => {
    const { dto, errors } = await transformAndValidate({});

    expect(errors).toHaveLength(0);
    expect(dto.page).toBe(1);
    expect(dto.limit).toBe(12);
    expect(dto.sortBy).toBe('createdAt');
    expect(dto.sortOrder).toBe('desc');
  });

  it('should accept a valid price range', async () => {
    const { dto, errors } = await transformAndValidate({
      minPrice: '100',
      maxPrice: '500',
    });

    expect(errors).toHaveLength(0);
    expect(dto.minPrice).toBe(100);
    expect(dto.maxPrice).toBe(500);
  });

  it('should accept equal minimum and maximum prices', async () => {
    const { errors } = await transformAndValidate({
      minPrice: '250',
      maxPrice: '250',
    });

    expect(errors).toHaveLength(0);
  });

  it('should reject minimum price greater than maximum price', async () => {
    const { errors } = await transformAndValidate({
      minPrice: '500',
      maxPrice: '100',
    });

    expect(errors.some((error) => error.property === 'minPrice')).toBe(true);
  });

  it('should reject negative prices', async () => {
    const { errors } = await transformAndValidate({
      minPrice: '-10',
    });

    expect(errors.some((error) => error.property === 'minPrice')).toBe(true);
  });

  it('should convert inStock string values to booleans', async () => {
    const trueResult = await transformAndValidate({ inStock: 'true' });
    const falseResult = await transformAndValidate({ inStock: 'false' });

    expect(trueResult.errors).toHaveLength(0);
    expect(falseResult.errors).toHaveLength(0);
    expect(trueResult.dto.inStock).toBe(true);
    expect(falseResult.dto.inStock).toBe(false);
  });

  it('should reject invalid inStock values', async () => {
    const { errors } = await transformAndValidate({
      inStock: 'yes',
    });

    expect(errors.some((error) => error.property === 'inStock')).toBe(true);
  });

  it('should reject page sizes greater than 100', async () => {
    const { errors } = await transformAndValidate({
      limit: '101',
    });

    expect(errors.some((error) => error.property === 'limit')).toBe(true);
  });

  it('should reject unsupported sorting fields', async () => {
    const { errors } = await transformAndValidate({
      sortBy: 'inventory',
    });

    expect(errors.some((error) => error.property === 'sortBy')).toBe(true);
  });

  describe('search transformation', () => {
    it('should trim whitespace from a search string', async () => {
      const { dto, errors } = await transformAndValidate({
        search: '  laptop  ',
      });

      expect(errors).toHaveLength(0);
      expect(dto.search).toBe('laptop');
    });

    it('should preserve non-string search values during transformation', async () => {
      const { errors } = await transformAndValidate({
        search: 123,
      });

      expect(errors.some((error) => error.property === 'search')).toBe(true);
    });
  });

  describe('page transformation', () => {
    it('should convert a string page value to a number', async () => {
      const { dto, errors } = await transformAndValidate({
        page: '2',
      });

      expect(errors).toHaveLength(0);
      expect(dto.page).toBe(2);
      expect(typeof dto.page).toBe('number');
    });

    it('should reject a page value of zero', async () => {
      const { errors } = await transformAndValidate({
        page: '0',
      });

      expect(errors.some((error) => error.property === 'page')).toBe(true);
    });
  });
});

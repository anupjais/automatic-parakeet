import { IsValidPriceRange } from './is-valid-price-range.validator.js';
import { validate } from 'class-validator';

class TestPriceRangeDto {
  @IsValidPriceRange('maxPrice')
  minPrice?: number;

  maxPrice?: number;
}

describe('IsValidPriceRange', () => {
  const validateDto = async (data: Record<string, unknown>) => {
    const dto = Object.assign(new TestPriceRangeDto(), data);
    return validate(dto);
  };

  it('should accept a valid price range', async () => {
    const errors = await validateDto({
      minPrice: 100,
      maxPrice: 500,
    });

    expect(errors).toHaveLength(0);
  });

  it('should accept equal minimum and maximum prices', async () => {
    const errors = await validateDto({
      minPrice: 500,
      maxPrice: 500,
    });

    expect(errors).toHaveLength(0);
  });

  it('should reject minimum price greater than maximum price', async () => {
    const errors = await validateDto({
      minPrice: 600,
      maxPrice: 500,
    });

    expect(errors).toHaveLength(1);
    expect(errors[0].constraints?.isValidPriceRange).toBe(
      'minPrice must be less than or equal to maxPrice',
    );
  });

  it('should accept an undefined minimum price', async () => {
    const errors = await validateDto({
      maxPrice: 500,
    });

    expect(errors).toHaveLength(0);
  });

  it('should accept an undefined maximum price', async () => {
    const errors = await validateDto({
      minPrice: 100,
    });

    expect(errors).toHaveLength(0);
  });

  it('should accept both prices as undefined', async () => {
    const errors = await validateDto({});

    expect(errors).toHaveLength(0);
  });

  it('should reject a non-numeric minimum price', async () => {
    const errors = await validateDto({
      minPrice: '100',
      maxPrice: 500,
    });

    expect(errors).toHaveLength(1);
  });

  it('should reject a non-numeric maximum price', async () => {
    const errors = await validateDto({
      minPrice: 100,
      maxPrice: '500',
    });

    expect(errors).toHaveLength(1);
  });

  it('should reject null minimum price', async () => {
    const errors = await validateDto({
      minPrice: null,
      maxPrice: 500,
    });

    expect(errors).toHaveLength(1);
  });

  it('should reject null maximum price', async () => {
    const errors = await validateDto({
      minPrice: 100,
      maxPrice: null,
    });

    expect(errors).toHaveLength(1);
  });
});

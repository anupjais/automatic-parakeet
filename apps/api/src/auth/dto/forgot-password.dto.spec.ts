import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ForgotPasswordDto } from './forgot-password.dto.js';

describe('ForgotPasswordDto', () => {
  const validData = {
    email: 'customer@example.com',
  };

  const validateDto = async (data: Record<string, unknown>) => {
    const dto = plainToInstance(ForgotPasswordDto, data);
    return validate(dto);
  };

  it('should accept valid forgot-password data', async () => {
    const errors = await validateDto(validData);
    expect(errors).toHaveLength(0);
  });

  describe('email validation', () => {
    it('should accept a valid email', async () => {
      const errors = await validateDto({
        email: 'user@example.com',
      });
      expect(errors).toHaveLength(0);
    });

    it('should reject an invalid email', async () => {
      const errors = await validateDto({
        email: 'invalid-email',
      });
      expect(errors.some((error) => error.property === 'email')).toBe(true);
    });

    it('should reject an email longer than 255 characters', async () => {
      const errors = await validateDto({
        email: `${'a'.repeat(250)}@test.com`,
      });
      expect(errors.some((error) => error.property === 'email')).toBe(true);
    });

    it('should reject an empty email', async () => {
      const errors = await validateDto({ email: '' });
      expect(errors.some((error) => error.property === 'email')).toBe(true);
    });

    it('should reject a non-string email', async () => {
      const errors = await validateDto({ email: 123 });
      expect(errors.some((error) => error.property === 'email')).toBe(true);
    });
  });
});

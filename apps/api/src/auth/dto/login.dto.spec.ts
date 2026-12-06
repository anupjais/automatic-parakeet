import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { LoginDto } from './login.dto.js';

describe('LoginDto', () => {
  const validData = {
    email: 'customer@example.com',
    password: 'SecurePass123!',
  };

  const validateDto = async (data: Record<string, unknown>) => {
    const dto = plainToInstance(LoginDto, data);
    return validate(dto);
  };

  it('should accept valid login data', async () => {
    const errors = await validateDto(validData);
    expect(errors).toHaveLength(0);
  });

  describe('email validation', () => {
    it('should accept a valid email', async () => {
      const errors = await validateDto({
        ...validData,
        email: 'user@example.com',
      });
      expect(errors).toHaveLength(0);
    });

    it('should reject an invalid email', async () => {
      const errors = await validateDto({
        ...validData,
        email: 'invalid-email',
      });
      expect(errors.some((error) => error.property === 'email')).toBe(true);
    });

    it('should reject an email longer than 255 characters', async () => {
      const errors = await validateDto({
        ...validData,
        email: `${'a'.repeat(250)}@test.com`,
      });
      expect(errors.some((error) => error.property === 'email')).toBe(true);
    });

    it('should reject a non-string email', async () => {
      const errors = await validateDto({
        ...validData,
        email: 123,
      });
      expect(errors.some((error) => error.property === 'email')).toBe(true);
    });
  });

  describe('password validation', () => {
    it('should accept a password with exactly 72 characters', async () => {
      const errors = await validateDto({
        ...validData,
        password: 'A'.repeat(72),
      });
      expect(errors).toHaveLength(0);
    });

    it('should reject a password longer than 72 characters', async () => {
      const errors = await validateDto({
        ...validData,
        password: 'A'.repeat(73),
      });
      expect(errors.some((error) => error.property === 'password')).toBe(true);
    });

    it('should reject a non-string password', async () => {
      const errors = await validateDto({
        ...validData,
        password: 12345678,
      });
      expect(errors.some((error) => error.property === 'password')).toBe(true);
    });

    it('should accept an empty string according to the current decorators', async () => {
      const errors = await validateDto({
        ...validData,
        password: '',
      });
      expect(errors).toHaveLength(0);
    });
  });
});

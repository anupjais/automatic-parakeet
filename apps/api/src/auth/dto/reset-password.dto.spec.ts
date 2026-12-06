import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ResetPasswordDto } from './reset-password.dto.js';

describe('ResetPasswordDto', () => {
  const validData = {
    token: 'valid-reset-token',
    password: 'SecurePass123!',
  };

  const validateDto = async (data: Record<string, unknown>) => {
    const dto = plainToInstance(ResetPasswordDto, data);
    return validate(dto);
  };

  it('should accept valid reset-password data', async () => {
    const errors = await validateDto(validData);
    expect(errors).toHaveLength(0);
  });

  describe('token validation', () => {
    it('should accept a non-empty string token', async () => {
      const errors = await validateDto({
        ...validData,
        token: 'reset-token-123',
      });
      expect(errors).toHaveLength(0);
    });

    it('should reject an empty token', async () => {
      const errors = await validateDto({
        ...validData,
        token: '',
      });
      expect(errors.some((error) => error.property === 'token')).toBe(true);
    });

    it('should reject a non-string token', async () => {
      const errors = await validateDto({
        ...validData,
        token: 123,
      });
      expect(errors.some((error) => error.property === 'token')).toBe(true);
    });

    it('should reject a missing token', async () => {
      const { token: _token, ...data } = validData;
      const errors = await validateDto(data);
      expect(errors.some((error) => error.property === 'token')).toBe(true);
    });
  });

  describe('password validation', () => {
    it('should accept a password with exactly 8 characters', async () => {
      const errors = await validateDto({
        ...validData,
        password: 'Pass123!',
      });
      expect(errors).toHaveLength(0);
    });

    it('should accept a password with exactly 72 characters', async () => {
      const errors = await validateDto({
        ...validData,
        password: 'A'.repeat(72),
      });
      expect(errors).toHaveLength(0);
    });

    it('should reject a password shorter than 8 characters', async () => {
      const errors = await validateDto({
        ...validData,
        password: 'Pass123',
      });
      expect(errors.some((error) => error.property === 'password')).toBe(true);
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

    it('should reject a missing password', async () => {
      const { password: _password, ...data } = validData;
      const errors = await validateDto(data);
      expect(errors.some((error) => error.property === 'password')).toBe(true);
    });
  });
});

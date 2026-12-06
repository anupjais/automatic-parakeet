import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { VerifyEmailDto } from './verify-email.dto.js';

describe('VerifyEmailDto', () => {
  const validData = {
    token: 'valid-verification-token-123',
  };

  const validateDto = async (data: Record<string, unknown>) => {
    const dto = plainToInstance(VerifyEmailDto, data);
    return validate(dto);
  };

  it('should accept valid verification data', async () => {
    const errors = await validateDto(validData);
    expect(errors).toHaveLength(0);
  });

  describe('token validation', () => {
    it('should accept a token with exactly 20 characters', async () => {
      const errors = await validateDto({
        token: 'A'.repeat(20),
      });
      expect(errors).toHaveLength(0);
    });

    it('should accept a token longer than 20 characters', async () => {
      const errors = await validateDto({
        token: 'A'.repeat(30),
      });
      expect(errors).toHaveLength(0);
    });

    it('should reject a token shorter than 20 characters', async () => {
      const errors = await validateDto({
        token: 'A'.repeat(19),
      });
      expect(errors.some((error) => error.property === 'token')).toBe(true);
    });

    it('should reject an empty token', async () => {
      const errors = await validateDto({
        token: '',
      });
      expect(errors.some((error) => error.property === 'token')).toBe(true);
    });

    it('should reject a non-string token', async () => {
      const errors = await validateDto({
        token: '12345678901234567890',
      });
      expect(errors.some((error) => error.property === 'token')).toBe(true);
    });

    it('should reject a missing token', async () => {
      const errors = await validateDto({});
      expect(errors.some((error) => error.property === 'token')).toBe(true);
    });
  });
});

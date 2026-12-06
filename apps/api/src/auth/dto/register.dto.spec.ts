import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { RegisterDto } from './register.dto.js';

describe('RegisterDto', () => {
  const validData = {
    name: 'Test Customer',
    email: 'customer@example.com',
    password: 'SecurePass123!',
  };

  const validateDto = async (data: Record<string, unknown>) => {
    const dto = plainToInstance(RegisterDto, data);
    return validate(dto);
  };

  it('should accept valid registration data', async () => {
    const errors = await validateDto(validData);
    expect(errors).toHaveLength(0);
  });

  describe('name validation', () => {
    it('should accept a name with exactly 2 characters', async () => {
      const errors = await validateDto({ ...validData, name: 'AB' });
      expect(errors).toHaveLength(0);
    });

    it('should accept a name with exactly 100 characters', async () => {
      const errors = await validateDto({
        ...validData,
        name: 'A'.repeat(100),
      });
      expect(errors).toHaveLength(0);
    });

    it('should reject a name shorter than 2 characters', async () => {
      const errors = await validateDto({ ...validData, name: 'A' });
      expect(errors.some((error) => error.property === 'name')).toBe(true);
    });

    it('should reject a name longer than 100 characters', async () => {
      const errors = await validateDto({
        ...validData,
        name: 'A'.repeat(101),
      });
      expect(errors.some((error) => error.property === 'name')).toBe(true);
    });

    it('should reject a non-string name', async () => {
      const errors = await validateDto({ ...validData, name: 123 });
      expect(errors.some((error) => error.property === 'name')).toBe(true);
    });
  });

  describe('email validation', () => {
    it('should reject an invalid email address', async () => {
      const errors = await validateDto({
        ...validData,
        email: 'invalid-email',
      });
      expect(errors.some((error) => error.property === 'email')).toBe(true);
    });

    it('should accept a valid email with exactly 254 characters', async () => {
      const domain = `${'a'.repeat(63)}.${'b'.repeat(63)}.${'c'.repeat(61)}`;
      const email = `${'x'.repeat(64)}@${domain}`;

      expect(email).toHaveLength(254);

      const errors = await validateDto({ ...validData, email });
      expect(errors).toHaveLength(0);
    });

    it('should reject an email longer than 255 characters', async () => {
      const email = `${'a'.repeat(246)}@test.com`;

      expect(email).toHaveLength(255);

      const errors = await validateDto({ ...validData, email });
      expect(errors.some((error) => error.property === 'email')).toBe(true);
    });

    it('should reject a non-string email', async () => {
      const errors = await validateDto({ ...validData, email: 123 });
      expect(errors.some((error) => error.property === 'email')).toBe(true);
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
  });
});

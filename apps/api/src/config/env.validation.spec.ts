import { describe, expect, it } from 'vitest';
import { envValidationSchema } from './env.validation.js';

const baseConfig = {
  DATABASE_URL:
    'postgresql://commerce_user:password@localhost:5432/commerce_db',
  JWT_ACCESS_SECRET: 'a'.repeat(32),
  JWT_REFRESH_SECRET: 'b'.repeat(32),
};

const externalServices = {
  RESEND_API_KEY: 're_test_key',
  EMAIL_FROM: 'test@example.com',
  CLOUDINARY_CLOUD_NAME: 'test-cloud',
  CLOUDINARY_API_KEY: 'test-key',
  CLOUDINARY_API_SECRET: 'test-secret',
};

describe('Environment validation', () => {
  describe('development environment', () => {
    it('should accept valid development configuration without Observe credentials', () => {
      const { error, value } = envValidationSchema.validate({
        ...baseConfig,
        ...externalServices,
        NODE_ENV: 'development',
      });

      expect(error).toBeUndefined();
      expect(value.PORT).toBe(3001);
      expect(value.COOKIE_SECURE).toBe(false);
      expect(value.FRONTEND_ORIGIN).toBe('http://localhost:3000');
    });
  });

  describe('test environment', () => {
    it('should accept configuration without external service credentials', () => {
      const { error, value } = envValidationSchema.validate({
        ...baseConfig,
        NODE_ENV: 'test',
      });

      expect(error).toBeUndefined();
      expect(value.COOKIE_SECURE).toBe(false);
    });
  });

  describe('production environment', () => {
    const productionConfig = {
      ...baseConfig,
      ...externalServices,
      NODE_ENV: 'production',
      OBSERVE_APP_KEY: 'production-app-key',
      OBSERVE_APP_SECRET: 'production-app-secret',
      FRONTEND_ORIGIN: 'https://store.example.com',
      COOKIE_SECURE: true,
    };

    it('should accept valid production configuration', () => {
      const { error } = envValidationSchema.validate(productionConfig);

      expect(error).toBeUndefined();
    });

    it('should reject missing Observe application key', () => {
      const config = {
        ...productionConfig,
        OBSERVE_APP_KEY: undefined,
      };
      const { error } = envValidationSchema.validate(config);

      expect(error).toBeDefined();
      expect(
        error?.details.some((detail) => detail.path[0] === 'OBSERVE_APP_KEY'),
      ).toBe(true);
    });

    it('should reject missing Observe application secret', () => {
      const config = {
        ...productionConfig,
        OBSERVE_APP_SECRET: undefined,
      };
      const { error } = envValidationSchema.validate(config);

      expect(error).toBeDefined();
      expect(
        error?.details.some(
          (detail) => detail.path[0] === 'OBSERVE_APP_SECRET',
        ),
      ).toBe(true);
    });

    it('should reject HTTP frontend origins', () => {
      const { error } = envValidationSchema.validate({
        ...productionConfig,
        FRONTEND_ORIGIN: 'http://store.example.com',
      });

      expect(error).toBeDefined();
    });

    it('should reject insecure cookies', () => {
      const { error } = envValidationSchema.validate({
        ...productionConfig,
        COOKIE_SECURE: false,
      });

      expect(error).toBeDefined();
    });

    it('should reject missing JWT access secret', () => {
      const config = {
        ...productionConfig,
        JWT_ACCESS_SECRET: undefined,
      };
      const { error } = envValidationSchema.validate(config);

      expect(error).toBeDefined();
    });

    it('should reject missing JWT refresh secret', () => {
      const config = {
        ...productionConfig,
        JWT_REFRESH_SECRET: undefined,
      };
      const { error } = envValidationSchema.validate(config);

      expect(error).toBeDefined();
    });
  });
});

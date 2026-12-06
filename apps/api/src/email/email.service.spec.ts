import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ConfigService } from '@nestjs/config';
import { InternalServerErrorException } from '@nestjs/common';

const mocks = vi.hoisted(() => ({
  resendConstructor: vi.fn(),
  send: vi.fn(),
}));

vi.mock('resend', () => ({
  Resend: class {
    emails = {
      send: mocks.send,
    };

    constructor(apiKey: string) {
      mocks.resendConstructor(apiKey);
    }
  },
}));

import { EmailService } from './email.service.js';

describe('EmailService', () => {
  const configValues: Record<string, string> = {
    NODE_ENV: 'test',
    EMAIL_FROM: 'store@example.com',
    FRONTEND_ORIGIN: 'https://store.example.com',
    RESEND_API_KEY: 'test-api-key',
  };

  let service: EmailService;

  const configMock = {
    get: vi.fn((key: string, defaultValue?: string) => {
      return configValues[key] ?? defaultValue;
    }),
    getOrThrow: vi.fn((key: string) => {
      const value = configValues[key];

      if (!value) {
        throw new Error(`Missing configuration: ${key}`);
      }

      return value;
    }),
  };

  function createService(environment: string) {
    configValues.NODE_ENV = environment;

    service = new EmailService(configMock as unknown as ConfigService);

    return service;
  }

  beforeEach(() => {
    vi.clearAllMocks();

    configValues.NODE_ENV = 'test';
    configValues.EMAIL_FROM = 'store@example.com';
    configValues.FRONTEND_ORIGIN = 'https://store.example.com';
    configValues.RESEND_API_KEY = 'test-api-key';

    mocks.send.mockResolvedValue({ data: { id: 'email-123' }, error: null });
  });

  describe('constructor', () => {
    it('should not initialize Resend in test environment', () => {
      createService('test');

      expect(mocks.resendConstructor).not.toHaveBeenCalled();
    });

    it('should initialize Resend outside test environment', () => {
      createService('production');

      expect(mocks.resendConstructor).toHaveBeenCalledWith('test-api-key');
    });

    it('should initialize Resend in development environment', () => {
      createService('development');

      expect(mocks.resendConstructor).toHaveBeenCalledWith('test-api-key');
    });
  });

  describe('sendVerificationEmail', () => {
    it('should skip delivery in test environment', async () => {
      createService('test');

      await service.sendVerificationEmail(
        'user@example.com',
        'verification-token',
      );

      expect(mocks.send).not.toHaveBeenCalled();
    });

    it('should log verification URL in development', async () => {
      createService('development');

      const loggerSpy = vi.spyOn(service['logger'], 'log');

      await service.sendVerificationEmail(
        'user@example.com',
        'verification-token',
      );

      expect(loggerSpy).toHaveBeenCalledWith(
        expect.stringContaining(
          'https://store.example.com/verify-email?token=verification-token',
        ),
      );

      expect(mocks.send).not.toHaveBeenCalled();
    });

    it('should send verification email in production', async () => {
      createService('production');

      await service.sendVerificationEmail(
        'user@example.com',
        'verification-token',
      );

      expect(mocks.send).toHaveBeenCalledWith(
        expect.objectContaining({
          from: 'store@example.com',
          to: 'user@example.com',
          subject: 'Verify your Premium Store account',
          html: expect.stringContaining(
            'https://store.example.com/verify-email?token=verification-token',
          ),
        }),
      );
    });

    it('should throw when Resend returns an error', async () => {
      createService('production');

      mocks.send.mockResolvedValue({
        error: { message: 'Delivery failed' },
      });

      await expect(
        service.sendVerificationEmail('user@example.com', 'token'),
      ).rejects.toThrow(InternalServerErrorException);
    });

    it('should handle unexpected provider exceptions', async () => {
      createService('production');

      mocks.send.mockRejectedValue(new Error('Network failure'));

      await expect(
        service.sendVerificationEmail('user@example.com', 'token'),
      ).rejects.toThrow(InternalServerErrorException);
    });
  });

  describe('sendPasswordResetEmail', () => {
    it('should skip delivery in test environment', async () => {
      createService('test');

      await service.sendPasswordResetEmail('user@example.com', 'reset-token');

      expect(mocks.send).not.toHaveBeenCalled();
    });

    it('should log reset URL in development', async () => {
      createService('development');

      const loggerSpy = vi.spyOn(service['logger'], 'log');

      await service.sendPasswordResetEmail('user@example.com', 'reset-token');

      expect(loggerSpy).toHaveBeenCalledWith(
        expect.stringContaining(
          'https://store.example.com/reset-password?token=reset-token',
        ),
      );

      expect(mocks.send).not.toHaveBeenCalled();
    });

    it('should send password reset email in production', async () => {
      createService('production');

      await service.sendPasswordResetEmail('user@example.com', 'reset-token');

      expect(mocks.send).toHaveBeenCalledWith(
        expect.objectContaining({
          to: 'user@example.com',
          subject: 'Reset your Premium Store password',
          html: expect.stringContaining(
            'https://store.example.com/reset-password?token=reset-token',
          ),
        }),
      );
    });

    it('should throw when Resend returns an error', async () => {
      createService('production');

      mocks.send.mockResolvedValue({
        error: { message: 'Reset email failed' },
      });

      await expect(
        service.sendPasswordResetEmail('user@example.com', 'token'),
      ).rejects.toThrow(InternalServerErrorException);
    });

    it('should handle unexpected provider exceptions', async () => {
      createService('production');

      mocks.send.mockRejectedValue(new Error('Network failure'));

      await expect(
        service.sendPasswordResetEmail('user@example.com', 'token'),
      ).rejects.toThrow(InternalServerErrorException);
    });
  });

  describe('sendOrderConfirmationEmail', () => {
    const order = {
      orderNumber: 'ORD-1001',
      total: { toString: () => '2500.00' },
      currency: 'INR',
      items: [
        {
          productName: 'Laptop',
          variantName: '16GB RAM',
          quantity: 1,
          lineTotal: { toString: () => '2500.00' },
        },
      ],
    };

    it('should skip delivery in test environment', async () => {
      createService('test');

      await service.sendOrderConfirmationEmail('user@example.com', order);

      expect(mocks.send).not.toHaveBeenCalled();
    });

    it('should send order confirmation with order details', async () => {
      createService('production');

      await service.sendOrderConfirmationEmail('user@example.com', order);

      expect(mocks.send).toHaveBeenCalledWith(
        expect.objectContaining({
          to: 'user@example.com',
          subject: 'Order confirmation - ORD-1001',
          html: expect.stringContaining('2500.00'),
        }),
      );
    });

    it('should escape HTML in order details', async () => {
      createService('production');

      await service.sendOrderConfirmationEmail('user@example.com', {
        ...order,
        orderNumber: '<script>alert(1)</script>',
        items: [
          {
            ...order.items[0],
            productName: '<img src=x>',
            variantName: '"onerror="alert(1)',
          },
        ],
      });

      const html = mocks.send.mock.calls[0][0].html;

      expect(html).not.toContain('<script>');
      expect(html).not.toContain('<img src=x>');
      expect(html).toContain('&lt;script&gt;');
      expect(html).toContain('&lt;img');
    });

    it('should not throw when the email provider returns an error', async () => {
      createService('production');

      mocks.send.mockResolvedValue({
        error: { message: 'Email failed' },
      });

      await expect(
        service.sendOrderConfirmationEmail('user@example.com', order),
      ).resolves.toBeUndefined();
    });

    it('should swallow unexpected provider exceptions', async () => {
      createService('production');

      mocks.send.mockRejectedValue(new Error('Network failure'));

      await expect(
        service.sendOrderConfirmationEmail('user@example.com', order),
      ).resolves.toBeUndefined();
    });
  });

  describe('sendShipmentNotificationEmail', () => {
    const order = {
      orderNumber: 'ORD-1002',
      trackingNumber: 'TRACK-123',
      carrier: 'Express Delivery',
      trackingUrl: 'https://tracking.example.com/123',
      estimatedDeliveryAt: new Date('2026-12-10T00:00:00.000Z'),
    };

    it('should skip delivery in test environment', async () => {
      createService('test');

      await service.sendShipmentNotificationEmail('user@example.com', order);

      expect(mocks.send).not.toHaveBeenCalled();
    });

    it('should send shipment details in production', async () => {
      createService('production');

      await service.sendShipmentNotificationEmail('user@example.com', order);

      expect(mocks.send).toHaveBeenCalledWith(
        expect.objectContaining({
          to: 'user@example.com',
          subject: expect.stringContaining('ORD-1002'),
          html: expect.stringContaining('TRACK-123'),
        }),
      );
    });

    it('should support missing optional tracking details', async () => {
      createService('production');

      await service.sendShipmentNotificationEmail('user@example.com', {
        ...order,
        trackingNumber: null,
        carrier: null,
        trackingUrl: null,
        estimatedDeliveryAt: null,
      });

      expect(mocks.send).toHaveBeenCalled();
    });

    it('should escape shipment tracking information', async () => {
      createService('production');

      await service.sendShipmentNotificationEmail('user@example.com', {
        ...order,
        trackingNumber: '<script>alert(1)</script>',
        carrier: '<img src=x>',
        trackingUrl: 'https://example.com/?q="test"',
      });

      const html = mocks.send.mock.calls[0][0].html;

      expect(html).not.toContain('<script>');
      expect(html).not.toContain('<img src=x>');
      expect(html).toContain('&lt;script&gt;');
      expect(html).toContain('&lt;img');
    });

    it('should swallow provider errors', async () => {
      createService('production');

      mocks.send.mockRejectedValue(new Error('Network failure'));

      await expect(
        service.sendShipmentNotificationEmail('user@example.com', order),
      ).resolves.toBeUndefined();
    });
  });

  describe('sendDeliveryNotificationEmail', () => {
    it('should skip delivery in test environment', async () => {
      createService('test');

      await service.sendDeliveryNotificationEmail('user@example.com', {
        orderNumber: 'ORD-1003',
        deliveredAt: new Date(),
      });

      expect(mocks.send).not.toHaveBeenCalled();
    });

    it('should send delivery notification with delivery date', async () => {
      createService('production');

      await service.sendDeliveryNotificationEmail('user@example.com', {
        orderNumber: 'ORD-1003',
        deliveredAt: new Date('2026-12-05T00:00:00.000Z'),
      });

      expect(mocks.send).toHaveBeenCalledWith(
        expect.objectContaining({
          to: 'user@example.com',
          subject: expect.stringContaining('ORD-1003'),
          html: expect.stringContaining('Delivered on:'),
        }),
      );
    });

    it('should send delivery notification without delivery date', async () => {
      createService('production');

      await service.sendDeliveryNotificationEmail('user@example.com', {
        orderNumber: 'ORD-1003',
        deliveredAt: null,
      });

      expect(mocks.send).toHaveBeenCalled();
    });

    it('should swallow provider errors', async () => {
      createService('production');

      mocks.send.mockRejectedValue(new Error('Network failure'));

      await expect(
        service.sendDeliveryNotificationEmail('user@example.com', {
          orderNumber: 'ORD-1003',
          deliveredAt: null,
        }),
      ).resolves.toBeUndefined();
    });
  });
});

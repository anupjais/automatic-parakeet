import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  connect: vi.fn(),
  disconnect: vi.fn(),
  adapterConstructor: vi.fn(),
  prismaConstructor: vi.fn(),
}));

vi.mock('@prisma/adapter-pg', () => ({
  PrismaPg: class {
    constructor(options: unknown) {
      mocks.adapterConstructor(options);
    }
  },
}));

vi.mock('../generated/prisma/client.js', () => ({
  PrismaClient: class {
    constructor(options: unknown) {
      mocks.prismaConstructor(options);
    }

    $connect = mocks.connect;
    $disconnect = mocks.disconnect;
  },
}));

import { PrismaService } from './prisma.service.js';

describe('PrismaService', () => {
  let service: PrismaService;
  const originalDatabaseUrl = process.env.DATABASE_URL;

  beforeEach(() => {
    vi.clearAllMocks();

    process.env.DATABASE_URL =
      'postgresql://test:test@localhost:5432/commerce_test_db';

    mocks.connect.mockResolvedValue(undefined);
    mocks.disconnect.mockResolvedValue(undefined);
  });

  afterEach(() => {
    if (originalDatabaseUrl === undefined) {
      delete process.env.DATABASE_URL;
    } else {
      process.env.DATABASE_URL = originalDatabaseUrl;
    }
  });

  describe('constructor', () => {
    it('should throw when DATABASE_URL is missing', () => {
      delete process.env.DATABASE_URL;

      expect(() => new PrismaService()).toThrow(
        'DATABASE_URL is not configured',
      );

      expect(mocks.adapterConstructor).not.toHaveBeenCalled();
      expect(mocks.prismaConstructor).not.toHaveBeenCalled();
    });

    it('should initialize PostgreSQL adapter with DATABASE_URL', () => {
      service = new PrismaService();

      expect(mocks.adapterConstructor).toHaveBeenCalledWith({
        connectionString:
          'postgresql://test:test@localhost:5432/commerce_test_db',
      });
    });

    it('should initialize PrismaClient with the PostgreSQL adapter', () => {
      service = new PrismaService();

      expect(mocks.prismaConstructor).toHaveBeenCalledWith({
        adapter: expect.any(Object),
      });
    });
  });

  describe('onModuleInit', () => {
    beforeEach(() => {
      service = new PrismaService();
    });

    it('should connect successfully', async () => {
      const loggerSpy = vi.spyOn(service['logger'], 'log');

      await expect(service.onModuleInit()).resolves.toBeUndefined();

      expect(mocks.connect).toHaveBeenCalledTimes(1);

      expect(loggerSpy).toHaveBeenCalledWith('Database connected successfully');
    });

    it('should log and rethrow connection errors', async () => {
      const error = new Error('Connection refused');

      mocks.connect.mockRejectedValue(error);

      const loggerSpy = vi.spyOn(service['logger'], 'error');

      await expect(service.onModuleInit()).rejects.toThrow(
        'Connection refused',
      );

      expect(loggerSpy).toHaveBeenCalledWith(
        'Database connection failed',
        error.stack,
      );
    });

    it('should handle non-Error connection failures', async () => {
      mocks.connect.mockRejectedValue('Unknown connection failure');

      const loggerSpy = vi.spyOn(service['logger'], 'error');

      await expect(service.onModuleInit()).rejects.toBe(
        'Unknown connection failure',
      );

      expect(loggerSpy).toHaveBeenCalledWith(
        'Database connection failed',
        undefined,
      );
    });
  });

  describe('onModuleDestroy', () => {
    beforeEach(() => {
      service = new PrismaService();
    });

    it('should disconnect successfully', async () => {
      const loggerSpy = vi.spyOn(service['logger'], 'log');

      await expect(service.onModuleDestroy()).resolves.toBeUndefined();

      expect(mocks.disconnect).toHaveBeenCalledTimes(1);

      expect(loggerSpy).toHaveBeenCalledWith('Database connection closed');
    });

    it('should propagate disconnection errors', async () => {
      mocks.disconnect.mockRejectedValue(new Error('Disconnection failed'));

      await expect(service.onModuleDestroy()).rejects.toThrow(
        'Disconnection failed',
      );
    });
  });
});

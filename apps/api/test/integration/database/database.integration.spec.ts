import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import {
  closeTestDatabase,
  createTestDatabase,
} from '../../helpers/database.js';

import type { PrismaService } from '../../../src/database/prisma.service.js';

describe('PostgreSQL Integration', () => {
  let prisma: PrismaService;

  beforeAll(async () => {
    prisma = await createTestDatabase();
  });

  afterAll(async () => {
    if (prisma) {
      await closeTestDatabase(prisma);
    }
  });

  it('should connect to PostgreSQL successfully', async () => {
    const result = await prisma.$queryRaw<
      Array<{ current_database: string }>
    >`SELECT current_database()`;

    expect(result).toHaveLength(1);
    expect(result[0].current_database).toBe('commerce_test_db');
  });

  it('should execute a real PostgreSQL query', async () => {
    const result = await prisma.$queryRaw<
      Array<{ result: number }>
    >`SELECT 1 AS result`;

    expect(result[0].result).toBe(1);
  });

  it('should expose the expected database models', async () => {
    const result = await prisma.user.count();

    expect(result).toEqual(expect.any(Number));
  });
});

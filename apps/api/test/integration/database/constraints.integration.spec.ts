import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import {
  closeTestDatabase,
  createTestDatabase,
} from '../../helpers/database.js';

import type { PrismaService } from '../../../src/database/prisma.service.js';

describe('PostgreSQL Unique Constraints', () => {
  let prisma: PrismaService;

  beforeAll(async () => {
    prisma = await createTestDatabase();
  });

  afterAll(async () => {
    if (prisma) {
      await closeTestDatabase(prisma);
    }
  });

  it('should reject duplicate category slugs', async () => {
    const slug = `constraint-category-${randomUUID()}`;

    try {
      await prisma.category.create({
        data: {
          name: 'Constraint Test Category',
          slug,
        },
      });

      await expect(
        prisma.category.create({
          data: {
            name: 'Duplicate Category',
            slug,
          },
        }),
      ).rejects.toMatchObject({
        code: 'P2002',
      });
    } finally {
      await prisma.category.deleteMany({
        where: { slug },
      });
    }
  });

  it('should reject duplicate user emails', async () => {
    const email = `constraint-${randomUUID()}@example.test`;

    try {
      await prisma.user.create({
        data: {
          name: 'Constraint Test User',
          email,
          passwordHash: 'integration-test-hash',
        },
      });

      await expect(
        prisma.user.create({
          data: {
            name: 'Duplicate User',
            email,
            passwordHash: 'integration-test-hash',
          },
        }),
      ).rejects.toMatchObject({
        code: 'P2002',
      });
    } finally {
      await prisma.user.deleteMany({
        where: { email },
      });
    }
  });

  it('should reject multiple carts for the same user', async () => {
    const email = `cart-constraint-${randomUUID()}@example.test`;

    const user = await prisma.user.create({
      data: {
        name: 'Cart Constraint User',
        email,
        passwordHash: 'integration-test-hash',
      },
    });

    try {
      await prisma.cart.create({
        data: {
          userId: user.id,
        },
      });

      await expect(
        prisma.cart.create({
          data: {
            userId: user.id,
          },
        }),
      ).rejects.toMatchObject({
        code: 'P2002',
      });
    } finally {
      await prisma.cart.deleteMany({
        where: { userId: user.id },
      });

      await prisma.user.delete({
        where: { id: user.id },
      });
    }
  });
});

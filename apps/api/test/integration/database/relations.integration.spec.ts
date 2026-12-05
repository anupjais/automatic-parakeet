import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import {
  closeTestDatabase,
  createTestDatabase,
} from '../../helpers/database.js';

import type { PrismaService } from '../../../src/database/prisma.service.js';

describe('PostgreSQL Foreign Key & Cascade Constraints', () => {
  let prisma: PrismaService;

  beforeAll(async () => {
    prisma = await createTestDatabase();
  });

  afterAll(async () => {
    if (prisma) {
      await closeTestDatabase(prisma);
    }
  });

  it('should reject products referencing a nonexistent category', async () => {
    await expect(
      prisma.product.create({
        data: {
          name: 'Invalid Category Product',
          slug: `invalid-category-${randomUUID()}`,
          categoryId: randomUUID(),
        },
      }),
    ).rejects.toMatchObject({
      code: 'P2003',
    });
  });

  it('should prevent deleting a category containing products', async () => {
    const suffix = randomUUID();
    const slug = `restrict-category-${suffix}`;

    const category = await prisma.category.create({
      data: {
        name: 'Restrict Test Category',
        slug,
      },
    });

    const product = await prisma.product.create({
      data: {
        name: 'Restrict Test Product',
        slug: `restrict-product-${suffix}`,
        categoryId: category.id,
      },
    });

    try {
      await expect(
        prisma.category.delete({
          where: { id: category.id },
        }),
      ).rejects.toMatchObject({
        code: 'P2003',
      });
    } finally {
      await prisma.product.delete({
        where: { id: product.id },
      });

      await prisma.category.delete({
        where: { id: category.id },
      });
    }
  });

  it('should set child category parentId to null when parent is deleted', async () => {
    const suffix = randomUUID();

    const parent = await prisma.category.create({
      data: {
        name: 'Parent Category',
        slug: `parent-${suffix}`,
      },
    });

    const child = await prisma.category.create({
      data: {
        name: 'Child Category',
        slug: `child-${suffix}`,
        parentId: parent.id,
      },
    });

    try {
      await prisma.category.delete({
        where: { id: parent.id },
      });

      const updatedChild = await prisma.category.findUnique({
        where: { id: child.id },
      });

      expect(updatedChild).not.toBeNull();
      expect(updatedChild?.parentId).toBeNull();
    } finally {
      await prisma.category.deleteMany({
        where: { id: child.id },
      });
    }
  });

  it('should cascade delete addresses and cart when a user is deleted', async () => {
    const email = `cascade-${randomUUID()}@example.test`;

    const user = await prisma.user.create({
      data: {
        name: 'Cascade Test User',
        email,
        passwordHash: 'integration-test-hash',
      },
    });

    await prisma.address.create({
      data: {
        userId: user.id,
        fullName: 'Cascade Test User',
        phone: '9999999999',
        addressLine1: 'Integration Test Street',
        city: 'Pune',
        state: 'Maharashtra',
        postalCode: '411001',
        country: 'India',
      },
    });

    await prisma.cart.create({
      data: {
        userId: user.id,
      },
    });

    await prisma.user.delete({
      where: { id: user.id },
    });

    const [addressCount, cartCount] = await Promise.all([
      prisma.address.count({
        where: { userId: user.id },
      }),
      prisma.cart.count({
        where: { userId: user.id },
      }),
    ]);

    expect(addressCount).toBe(0);
    expect(cartCount).toBe(0);
  });
});

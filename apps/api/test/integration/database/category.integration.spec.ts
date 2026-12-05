import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import {
  closeTestDatabase,
  createTestDatabase,
} from '../../helpers/database.js';

import type { PrismaService } from '../../../src/database/prisma.service.js';

describe('Category PostgreSQL Integration', () => {
  let prisma: PrismaService;

  const suffix = randomUUID();
  const slug = `integration-category-${suffix}`;

  beforeAll(async () => {
    prisma = await createTestDatabase();
  });

  afterAll(async () => {
    if (prisma) {
      await prisma.category.deleteMany({
        where: { slug },
      });

      await closeTestDatabase(prisma);
    }
  });

  it('should create, read, update and delete a category', async () => {
    const created = await prisma.category.create({
      data: {
        name: `Integration Category ${suffix}`,
        slug,
        description: 'PostgreSQL integration test',
      },
    });

    expect(created.id).toBeDefined();
    expect(created.slug).toBe(slug);

    const found = await prisma.category.findUnique({
      where: { id: created.id },
    });

    expect(found?.name).toBe(created.name);

    const updated = await prisma.category.update({
      where: { id: created.id },
      data: { name: 'Updated Integration Category' },
    });

    expect(updated.name).toBe('Updated Integration Category');

    await prisma.category.delete({
      where: { id: created.id },
    });

    const deleted = await prisma.category.findUnique({
      where: { id: created.id },
    });

    expect(deleted).toBeNull();
  });
});

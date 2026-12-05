import { PrismaService } from '../../src/database/prisma.service.js';

const TEST_DATABASE_NAME = 'commerce_test_db';

export function assertTestDatabase(): void {
  const databaseUrl = process.env.DATABASE_URL;

  if (!databaseUrl) {
    throw new Error('DATABASE_URL is not configured');
  }

  const parsedUrl = new URL(databaseUrl);
  const databaseName = parsedUrl.pathname.replace(/^\/+/, '');

  if (databaseName !== TEST_DATABASE_NAME) {
    throw new Error(
      `Unsafe database target: expected "${TEST_DATABASE_NAME}", received "${databaseName}".`,
    );
  }

  if (process.env.NODE_ENV !== 'test') {
    throw new Error('Integration tests must run with NODE_ENV=test.');
  }
}

export async function createTestDatabase(): Promise<PrismaService> {
  assertTestDatabase();

  const prisma = new PrismaService();

  try {
    await prisma.$connect();
    await prisma.$queryRaw`SELECT 1`;

    return prisma;
  } catch (error) {
    await prisma.$disconnect();
    throw error;
  }
}

export async function closeTestDatabase(prisma: PrismaService): Promise<void> {
  await prisma.$disconnect();
}

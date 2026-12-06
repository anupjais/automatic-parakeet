import { randomUUID } from 'node:crypto';

import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';

import { AuthService } from '../../../src/auth/auth.service.js';
import { PrismaService } from '../../../src/database/prisma.service.js';
import { EmailService } from '../../../src/email/email.service.js';
import { UserRole, UserStatus } from '../../../src/generated/prisma/enums.js';

import {
  generateRefreshToken,
  hashRefreshToken,
} from '../../../src/auth/utils/refresh-token.util.js';

import {
  closeTestDatabase,
  createTestDatabase,
} from '../../helpers/database.js';

describe('Refresh Token Concurrency (PostgreSQL Integration)', () => {
  let prisma: PrismaService;
  let authService: AuthService;
  let userId: string | undefined;

  const suffix = randomUUID();
  const email = `refresh-concurrency-${suffix}@example.com`;

  const originalRefreshToken = generateRefreshToken();
  const sessionFamilyId = randomUUID();

  beforeAll(async () => {
    prisma = await createTestDatabase();

    const jwtService = {
      signAsync: vi.fn().mockResolvedValue('integration-access-token'),
    } as unknown as JwtService;

    const configService = {
      get: vi.fn((_key: string, defaultValue?: string) => defaultValue ?? '7d'),
    } as unknown as ConfigService;

    authService = new AuthService(
      prisma,
      jwtService,
      configService,
      {} as EmailService,
    );

    const user = await prisma.user.create({
      data: {
        name: 'Refresh Concurrency Test',
        email,
        passwordHash: 'integration-test-password-hash',
        role: UserRole.CUSTOMER,
        status: UserStatus.ACTIVE,
        emailVerifiedAt: new Date(),
      },
    });

    userId = user.id;

    await prisma.refreshSession.create({
      data: {
        userId: user.id,
        tokenHash: hashRefreshToken(originalRefreshToken),
        sessionFamilyId,
        expiresAt: new Date(Date.now() + 60 * 60 * 1000),
        userAgent: 'Vitest PostgreSQL Integration',
        ipAddress: '127.0.0.1',
      },
    });
  }, 30_000);

  afterAll(async () => {
    if (prisma && userId) {
      await prisma.user.delete({
        where: { id: userId },
      });
    }

    if (prisma) {
      await closeTestDatabase(prisma);
    }
  });

  it('should prevent concurrent reuse of the same refresh token', async () => {
    const results = await Promise.allSettled([
      authService.refresh(originalRefreshToken),
      authService.refresh(originalRefreshToken),
    ]);

    // Exactly one request may successfully rotate the original token.
    expect(
      results.filter((result) => result.status === 'fulfilled'),
    ).toHaveLength(1);
    expect(
      results.filter((result) => result.status === 'rejected'),
    ).toHaveLength(1);

    const successfulResult = results.find(
      (result) => result.status === 'fulfilled',
    );

    if (!successfulResult || successfulResult.status !== 'fulfilled') {
      throw new Error('Expected one successful refresh operation');
    }

    expect(successfulResult.value.accessToken).toBe('integration-access-token');

    // Inspect the persisted state using the real PostgreSQL connection.
    const sessions = await prisma.refreshSession.findMany({
      where: { sessionFamilyId },
      orderBy: { createdAt: 'asc' },
    });

    // One original session and at most one replacement.
    expect(sessions).toHaveLength(2);

    const originalSession = sessions.find(
      (session) => session.tokenHash === hashRefreshToken(originalRefreshToken),
    );

    expect(originalSession).toBeDefined();
    expect(originalSession?.revokedAt).toBeInstanceOf(Date);

    // Reuse detection must revoke every active session in the family.
    expect(sessions.every((session) => session.revokedAt !== null)).toBe(true);

    // The replacement returned by the successful request must exist,
    // but must not remain active after reuse detection.
    const replacementTokenHash = hashRefreshToken(
      successfulResult.value.refreshToken,
    );

    const replacementSession = sessions.find(
      (session) => session.tokenHash === replacementTokenHash,
    );

    expect(replacementSession).toBeDefined();
    expect(replacementSession?.revokedAt).toBeInstanceOf(Date);
  });
});

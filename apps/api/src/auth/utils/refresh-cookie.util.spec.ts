import { describe, expect, it, vi } from 'vitest';
import type { ConfigService } from '@nestjs/config';

import {
  getRefreshCookieName,
  getRefreshCookieOptions,
} from './refresh-cookie.util.js';

function createConfig(values: Record<string, unknown> = {}) {
  return {
    get: vi.fn((key: string, defaultValue?: unknown) => {
      return values[key] ?? defaultValue;
    }),
  } as unknown as ConfigService;
}

describe('getRefreshCookieOptions', () => {
  it('should return default cookie options', () => {
    const config = createConfig();

    expect(getRefreshCookieOptions(config)).toEqual({
      httpOnly: true,
      secure: false,
      sameSite: 'strict',
      path: '/api/v1/auth',
      maxAge: 604_800_000,
    });
  });

  it('should use secure cookie configuration', () => {
    const config = createConfig({
      COOKIE_SECURE: true,
      JWT_REFRESH_TTL: '1d',
    });

    expect(getRefreshCookieOptions(config)).toEqual({
      httpOnly: true,
      secure: true,
      sameSite: 'strict',
      path: '/api/v1/auth',
      maxAge: 86_400_000,
    });
  });

  it('should support custom refresh token durations', () => {
    const config = createConfig({
      JWT_REFRESH_TTL: '30m',
    });

    expect(getRefreshCookieOptions(config).maxAge).toBe(1_800_000);
  });

  it('should reject invalid refresh token durations', () => {
    const config = createConfig({
      JWT_REFRESH_TTL: 'invalid',
    });

    expect(() => getRefreshCookieOptions(config)).toThrow(
      'Invalid refresh-token duration: invalid',
    );
  });
});

describe('getRefreshCookieName', () => {
  it('should return the standard cookie name when security is disabled', () => {
    expect(getRefreshCookieName(createConfig())).toBe('refresh_token');
  });

  it('should return the secure cookie name when security is enabled', () => {
    const config = createConfig({
      COOKIE_SECURE: true,
    });

    expect(getRefreshCookieName(config)).toBe('__Host-refresh_token');
  });
});

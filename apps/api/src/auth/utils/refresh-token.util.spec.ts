import { describe, expect, it } from 'vitest';

import {
  generateRefreshToken,
  hashRefreshToken,
} from './refresh-token.util.js';

describe('generateRefreshToken', () => {
  it('should generate a non-empty refresh token', () => {
    const token = generateRefreshToken();

    expect(token).toBeTruthy();
  });

  it('should generate a 64-character Base64URL token', () => {
    const token = generateRefreshToken();

    expect(token).toMatch(/^[A-Za-z0-9_-]{64}$/);
  });

  it('should generate different tokens across calls', () => {
    const firstToken = generateRefreshToken();
    const secondToken = generateRefreshToken();

    expect(firstToken).not.toBe(secondToken);
  });
});

describe('hashRefreshToken', () => {
  it('should generate a SHA-256 hexadecimal hash', () => {
    const hash = hashRefreshToken('hello');

    expect(hash).toBe(
      '2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824',
    );
  });

  it('should return the same hash for the same token', () => {
    const token = 'my-refresh-token';

    expect(hashRefreshToken(token)).toBe(hashRefreshToken(token));
  });

  it('should return different hashes for different tokens', () => {
    expect(hashRefreshToken('token-one')).not.toBe(
      hashRefreshToken('token-two'),
    );
  });
});

import { JwtService } from '@nestjs/jwt';

import { JWT_AUDIENCE, JWT_ISSUER } from './constants/jwt.constants.js';

describe('JWT token policy', () => {
  const secret = 'test-access-secret-key-at-least-32-characters-long';

  const signer = new JwtService({
    secret,
    signOptions: {
      algorithm: 'HS256',
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE,
      expiresIn: '15m',
    },
  });

  const verifier = new JwtService({
    secret,
    verifyOptions: {
      algorithms: ['HS256'],
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE,
    },
  });

  it('should sign and verify a token with the expected claims', async () => {
    const token = await signer.signAsync({
      sub: 'user-uuid-123',
      email: 'customer@example.com',
      role: 'CUSTOMER',
    });

    const payload = await verifier.verifyAsync(token);

    expect(payload).toMatchObject({
      sub: 'user-uuid-123',
      email: 'customer@example.com',
      role: 'CUSTOMER',
      iss: JWT_ISSUER,
      aud: JWT_AUDIENCE,
    });
  });

  it('should reject a token with an incorrect issuer', async () => {
    const invalidSigner = new JwtService({
      secret,
      signOptions: {
        algorithm: 'HS256',
        issuer: 'invalid-issuer',
        audience: JWT_AUDIENCE,
      },
    });

    const token = await invalidSigner.signAsync({
      sub: 'user-uuid-123',
    });

    await expect(verifier.verifyAsync(token)).rejects.toThrow();
  });

  it('should reject a token with an incorrect audience', async () => {
    const invalidSigner = new JwtService({
      secret,
      signOptions: {
        algorithm: 'HS256',
        issuer: JWT_ISSUER,
        audience: 'invalid-audience',
      },
    });

    const token = await invalidSigner.signAsync({
      sub: 'user-uuid-123',
    });

    await expect(verifier.verifyAsync(token)).rejects.toThrow();
  });

  it('should reject a token without issuer and audience claims', async () => {
    const invalidSigner = new JwtService({
      secret,
      signOptions: {
        algorithm: 'HS256',
      },
    });

    const token = await invalidSigner.signAsync({
      sub: 'user-uuid-123',
    });

    await expect(verifier.verifyAsync(token)).rejects.toThrow();
  });
});

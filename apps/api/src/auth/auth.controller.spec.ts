import { Test, TestingModule } from '@nestjs/testing';
import { UserRole } from '../generated/prisma/enums.js';

import { AuthController } from './auth.controller.js';

import { ConfigService } from '@nestjs/config';
import { AuthService } from './auth.service.js';

describe('AuthController', () => {
  let controller: AuthController;

  const authServiceMock = {
    register: vi.fn(),
    login: vi.fn(),
    refresh: vi.fn(),
    logout: vi.fn(),
    verifyEmail: vi.fn(),
    resendVerificationEmail: vi.fn(),
    forgotPassword: vi.fn(),
    resetPassword: vi.fn(),
  };

  const configServiceMock = {
    get: vi.fn((key: string, defaultValue?: unknown) => {
      if (key === 'COOKIE_SECURE') return false;
      if (key === 'JWT_REFRESH_TTL') return '7d';
      return defaultValue;
    }),
  };

  beforeEach(async () => {
    vi.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [
        {
          provide: AuthService,
          useValue: authServiceMock,
        },
        {
          provide: ConfigService,
          useValue: configServiceMock,
        },
      ],
    }).compile();

    controller = module.get<AuthController>(AuthController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('should return the authenticated user profile', () => {
    const user = {
      id: 'user-uuid-123',
      name: 'Test Customer',
      email: 'customer@example.com',
      role: UserRole.CUSTOMER,
    };

    expect(controller.getProfile(user)).toEqual(user);
  });

  it('should delegate registration to AuthService', async () => {
    const dto = {
      name: 'Test Customer',
      email: 'customer@example.com',
      password: 'TestPassword@123',
    };

    const expected = {
      message: 'Registration successful',
      user: { id: 'user-123' },
    };

    authServiceMock.register.mockResolvedValue(expected);

    await expect(controller.register(dto)).resolves.toEqual(expected);

    expect(authServiceMock.register).toHaveBeenCalledWith(dto);
  });

  it('should set refresh cookie and exclude refresh token from login response', async () => {
    const dto = {
      email: 'customer@example.com',
      password: 'TestPassword@123',
    };

    const response = {
      cookie: vi.fn(),
    } as any;

    authServiceMock.login.mockResolvedValue({
      accessToken: 'access-token',
      refreshToken: 'refresh-token',
      tokenType: 'Bearer',
      expiresIn: 900,
      user: { id: 'user-123' },
    });

    const result = await controller.login(dto, response);

    expect(result).toEqual({
      accessToken: 'access-token',
      tokenType: 'Bearer',
      expiresIn: 900,
      user: { id: 'user-123' },
    });

    expect(result).not.toHaveProperty('refreshToken');
    expect(response.cookie).toHaveBeenCalledWith(
      'refresh_token',
      'refresh-token',
      expect.objectContaining({
        httpOnly: true,
      }),
    );

    expect(authServiceMock.login).toHaveBeenCalledWith(dto);
  });

  it('should rotate refresh cookie and exclude refresh token from response', async () => {
    const request = {
      cookies: {
        refresh_token: 'old-refresh-token',
      },
    } as any;

    const response = {
      cookie: vi.fn(),
    } as any;

    authServiceMock.refresh.mockResolvedValue({
      accessToken: 'new-access-token',
      refreshToken: 'new-refresh-token',
      tokenType: 'Bearer',
      expiresIn: 900,
    });

    const result = await controller.refresh(request, response);

    expect(result).toEqual({
      accessToken: 'new-access-token',
      tokenType: 'Bearer',
      expiresIn: 900,
    });

    expect(result).not.toHaveProperty('refreshToken');

    expect(authServiceMock.refresh).toHaveBeenCalledWith('old-refresh-token');

    expect(response.cookie).toHaveBeenCalledWith(
      'refresh_token',
      'new-refresh-token',
      expect.objectContaining({
        httpOnly: true,
      }),
    );
  });

  it('should revoke session and clear refresh cookie on logout', async () => {
    const request = {
      cookies: {
        refresh_token: 'current-refresh-token',
      },
    } as any;

    const response = {
      clearCookie: vi.fn(),
    } as any;

    const expected = { message: 'Logged out successfully' };

    authServiceMock.logout.mockResolvedValue(expected);

    const result = await controller.logout(request, response);

    expect(result).toEqual(expected);

    expect(authServiceMock.logout).toHaveBeenCalledWith(
      'current-refresh-token',
    );

    expect(response.clearCookie).toHaveBeenCalledWith(
      'refresh_token',
      expect.not.objectContaining({ maxAge: expect.any(Number) }),
    );
  });

  it('should delegate email verification', async () => {
    const dto = { token: 'verification-token' };
    const expected = { message: 'Email verified successfully' };

    authServiceMock.verifyEmail.mockResolvedValue(expected);

    await expect(controller.verifyEmail(dto)).resolves.toEqual(expected);
    expect(authServiceMock.verifyEmail).toHaveBeenCalledWith(dto.token);
  });

  it('should delegate resend verification email', async () => {
    const dto = { email: 'customer@example.com' };
    authServiceMock.resendVerificationEmail.mockResolvedValue({
      message: 'Processed',
    });

    await expect(controller.resendVerificationEmail(dto)).resolves.toEqual({
      message: 'Processed',
    });
    expect(authServiceMock.resendVerificationEmail).toHaveBeenCalledWith(
      dto.email,
    );
  });

  it('should delegate forgot password', async () => {
    const dto = { email: 'customer@example.com' };
    authServiceMock.forgotPassword.mockResolvedValue({ message: 'Processed' });

    await expect(controller.forgotPassword(dto)).resolves.toEqual({
      message: 'Processed',
    });
    expect(authServiceMock.forgotPassword).toHaveBeenCalledWith(dto.email);
  });

  it('should delegate password reset', async () => {
    const dto = {
      token: 'reset-token',
      password: 'NewSecurePassword123!',
    };
    authServiceMock.resetPassword.mockResolvedValue({
      message: 'Password reset successfully',
    });

    await expect(controller.resetPassword(dto)).resolves.toEqual({
      message: 'Password reset successfully',
    });

    expect(authServiceMock.resetPassword).toHaveBeenCalledWith(
      dto.token,
      dto.password,
    );
  });

  it('should handle refresh when refresh cookie is missing', async () => {
    const request = { cookies: undefined } as any;
    const response = { cookie: vi.fn() } as any;

    authServiceMock.refresh.mockResolvedValue({
      accessToken: 'new-access-token',
      refreshToken: 'new-refresh-token',
      tokenType: 'Bearer',
      expiresIn: 900,
    });

    await controller.refresh(request, response);

    expect(authServiceMock.refresh).toHaveBeenCalledWith('');
  });

  it('should handle logout when refresh cookie is missing', async () => {
    const request = { cookies: undefined } as any;
    const response = { clearCookie: vi.fn() } as any;

    authServiceMock.logout.mockResolvedValue({
      message: 'Logged out successfully',
    });

    await controller.logout(request, response);

    expect(authServiceMock.logout).toHaveBeenCalledWith(undefined);
    expect(response.clearCookie).toHaveBeenCalledWith(
      'refresh_token',
      expect.not.objectContaining({ maxAge: expect.any(Number) }),
    );
  });

  it('should return refresh token in mobile login response', async () => {
    const dto = {
      email: 'customer@example.com',
      password: 'TestPassword@123',
    };

    const expected = {
      accessToken: 'mobile-access-token',
      refreshToken: 'mobile-refresh-token',
      tokenType: 'Bearer',
      expiresIn: 900,
      user: { id: 'user-123' },
    };

    authServiceMock.login.mockResolvedValue(expected);

    await expect(controller.mobileLogin(dto)).resolves.toEqual(expected);

    expect(authServiceMock.login).toHaveBeenCalledWith(dto);
  });

  it('should return rotated tokens for mobile refresh', async () => {
    const dto = { refreshToken: 'old-mobile-refresh-token' };

    const expected = {
      accessToken: 'new-mobile-access-token',
      refreshToken: 'new-mobile-refresh-token',
      tokenType: 'Bearer',
      expiresIn: 900,
      user: { id: 'user-123' },
    };

    authServiceMock.refresh.mockResolvedValue(expected);

    await expect(controller.mobileRefresh(dto)).resolves.toEqual(expected);

    expect(authServiceMock.refresh).toHaveBeenCalledWith(dto.refreshToken);
  });

  it('should revoke mobile refresh token on logout', async () => {
    const dto = { refreshToken: 'mobile-refresh-token' };
    const expected = { message: 'Logged out successfully' };

    authServiceMock.logout.mockResolvedValue(expected);

    await expect(controller.mobileLogout(dto)).resolves.toEqual(expected);

    expect(authServiceMock.logout).toHaveBeenCalledWith(dto.refreshToken);
  });
});

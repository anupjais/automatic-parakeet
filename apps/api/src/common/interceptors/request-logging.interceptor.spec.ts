import { CallHandler, ExecutionContext, Logger } from '@nestjs/common';
import type { Response } from 'express';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { of, throwError } from 'rxjs';

import { RequestLoggingInterceptor } from './request-logging.interceptor.js';
import type { RequestWithContext } from '../middleware/request-context.middleware.js';

describe('RequestLoggingInterceptor', () => {
  const interceptor = new RequestLoggingInterceptor();

  const loggerSpies = {
    log: vi.spyOn(Logger.prototype, 'log').mockImplementation(() => {}),
    warn: vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => {}),
    error: vi.spyOn(Logger.prototype, 'error').mockImplementation(() => {}),
  };

  afterEach(() => {
    vi.clearAllMocks();
  });

  function executeInterceptor(
    statusCode: number,
    observable = of({ success: true }),
  ) {
    const request = {
      requestId: 'request-123',
      method: 'GET',
      path: '/api/v1/health',
    } as RequestWithContext;

    const response = { statusCode } as Response;

    const httpContext = {
      getRequest: vi.fn().mockReturnValue(request),
      getResponse: vi.fn().mockReturnValue(response),
    };

    const executionContext = {
      switchToHttp: vi.fn().mockReturnValue(httpContext),
    } as unknown as ExecutionContext;

    const callHandler = {
      handle: vi.fn().mockReturnValue(observable),
    } as CallHandler;

    return interceptor.intercept(executionContext, callHandler);
  }

  it('should log successful requests', () => {
    executeInterceptor(200).subscribe();

    expect(loggerSpies.log).toHaveBeenCalledOnce();
    expect(loggerSpies.warn).not.toHaveBeenCalled();
    expect(loggerSpies.error).not.toHaveBeenCalled();

    const logData = JSON.parse(loggerSpies.log.mock.calls[0]?.[0] as string);

    expect(logData).toMatchObject({
      requestId: 'request-123',
      method: 'GET',
      path: '/api/v1/health',
      statusCode: 200,
    });
    expect(logData.durationMs).toEqual(expect.any(Number));
  });

  it('should warn for client errors', () => {
    executeInterceptor(404).subscribe();

    expect(loggerSpies.warn).toHaveBeenCalledOnce();
    expect(loggerSpies.log).not.toHaveBeenCalled();
    expect(loggerSpies.error).not.toHaveBeenCalled();
  });

  it('should error for server errors', () => {
    executeInterceptor(500).subscribe();

    expect(loggerSpies.error).toHaveBeenCalledOnce();
    expect(loggerSpies.log).not.toHaveBeenCalled();
    expect(loggerSpies.warn).not.toHaveBeenCalled();
  });

  it('should log when a request observable errors', () => {
    executeInterceptor(
      500,
      throwError(() => new Error('Request failed')),
    ).subscribe({
      error: () => {},
    });

    expect(loggerSpies.error).toHaveBeenCalledOnce();
  });
});

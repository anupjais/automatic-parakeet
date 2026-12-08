import type { NextFunction, Response } from 'express';
import { describe, expect, it, vi } from 'vitest';

import {
  RequestContextMiddleware,
  type RequestWithContext,
} from './request-context.middleware.js';

describe('RequestContextMiddleware', () => {
  const middleware = new RequestContextMiddleware();

  function executeMiddleware(requestId?: string) {
    const request = {
      header: vi.fn().mockReturnValue(requestId),
    } as unknown as RequestWithContext;

    const setHeader = vi.fn();

    const response = {
      setHeader,
    } as unknown as Response;

    const next = vi.fn() as NextFunction;

    middleware.use(request, response, next);

    return { request, setHeader, next };
  }

  it('should preserve a valid incoming request ID', () => {
    const { request, setHeader, next } = executeMiddleware('request-123');

    expect(request.requestId).toBe('request-123');
    expect(setHeader).toHaveBeenCalledWith('X-Request-ID', 'request-123');
    expect(next).toHaveBeenCalledOnce();
  });

  it('should generate a UUID when request ID is missing', () => {
    const { request, setHeader, next } = executeMiddleware();

    expect(request.requestId).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
    );
    expect(setHeader).toHaveBeenCalledWith('X-Request-ID', request.requestId);
    expect(next).toHaveBeenCalledOnce();
  });

  it('should replace an invalid request ID', () => {
    const { request, setHeader } = executeMiddleware('invalid request id');

    expect(request.requestId).not.toBe('invalid request id');
    expect(setHeader).toHaveBeenCalledWith('X-Request-ID', request.requestId);
  });

  it('should replace a request ID longer than 128 characters', () => {
    const { request } = executeMiddleware('a'.repeat(129));

    expect(request.requestId).not.toBe('a'.repeat(129));
  });
});

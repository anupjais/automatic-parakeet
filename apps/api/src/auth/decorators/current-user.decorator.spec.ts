import { ExecutionContext } from '@nestjs/common';
import { ROUTE_ARGS_METADATA } from '@nestjs/common/constants';
import { CurrentUser } from './current-user.decorator.js';

import type { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface.js';

describe('CurrentUser decorator', () => {
  class TestController {
    getProfile(_user: unknown) {}
  }

  const getDecoratorFactory = (field?: keyof AuthenticatedUser) => {
    (CurrentUser(field) as ParameterDecorator)(
      TestController.prototype,
      'getProfile',
      0,
    );

    const metadata = Reflect.getMetadata(
      ROUTE_ARGS_METADATA,
      TestController,
      'getProfile',
    );

    const entry = Object.values(metadata)[0] as {
      factory: (data: unknown, context: ExecutionContext) => unknown;
      data: unknown;
    };

    return entry;
  };

  const createExecutionContext = (user: unknown) =>
    ({
      switchToHttp: () => ({
        getRequest: () => ({ user }),
      }),
    }) as unknown as ExecutionContext;

  it('should return the authenticated user', () => {
    const user = {
      id: 'user-123',
      name: 'Test Customer',
      email: 'customer@example.com',
      role: 'CUSTOMER',
    };

    const { factory, data } = getDecoratorFactory();

    expect(factory(data, createExecutionContext(user))).toEqual(user);
  });

  it('should return a specific authenticated user property', () => {
    const user = {
      id: 'user-123',
      name: 'Test Customer',
      email: 'customer@example.com',
      role: 'CUSTOMER',
    };

    const { factory, data } = getDecoratorFactory('id');

    expect(factory(data, createExecutionContext(user))).toBe('user-123');
  });

  it('should return undefined for a specific property when the request has no user', () => {
    const { factory, data } = getDecoratorFactory('id');

    expect(factory(data, createExecutionContext(undefined))).toBeUndefined();
  });

  it('should return undefined when the request has no user', () => {
    const { factory, data } = getDecoratorFactory();

    expect(factory(data, createExecutionContext(undefined))).toBeUndefined();
  });
});

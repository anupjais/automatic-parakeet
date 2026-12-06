import { Reflector } from '@nestjs/core';
import { UserRole } from '../../generated/prisma/enums.js';
import { ROLES_KEY, Roles } from './roles.decorator.js';

describe('Roles decorator', () => {
  it('should set the required role metadata', () => {
    class TestController {
      @Roles(UserRole.ADMIN)
      adminOnly() {}
    }

    const reflector = new Reflector();

    expect(
      reflector.get<UserRole[]>(
        ROLES_KEY,
        Object.getOwnPropertyDescriptor(TestController.prototype, 'adminOnly')
          ?.value,
      ),
    ).toEqual([UserRole.ADMIN]);
  });

  it('should support multiple roles', () => {
    class TestController {
      @Roles(UserRole.ADMIN, UserRole.CUSTOMER)
      sharedAccess() {}
    }

    const reflector = new Reflector();

    expect(
      reflector.get<UserRole[]>(
        ROLES_KEY,
        Object.getOwnPropertyDescriptor(
          TestController.prototype,
          'sharedAccess',
        )?.value,
      ),
    ).toEqual([UserRole.ADMIN, UserRole.CUSTOMER]);
  });

  it('should support an empty roles array', () => {
    class TestController {
      @Roles()
      publicEndpoint() {}
    }

    const reflector = new Reflector();

    expect(
      reflector.get<UserRole[]>(
        ROLES_KEY,
        Object.getOwnPropertyDescriptor(
          TestController.prototype,
          'publicEndpoint',
        )?.value,
      ),
    ).toEqual([]);
  });
});

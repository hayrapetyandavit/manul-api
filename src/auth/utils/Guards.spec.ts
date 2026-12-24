import { ExecutionContext } from '@nestjs/common';
import { AdminGuard } from './Guards';

describe('AdminGuard', () => {
  const contextFor = (user?: object) =>
    ({
      switchToHttp: () => ({ getRequest: () => ({ user }) }),
    }) as unknown as ExecutionContext;

  it.each([
    ['an admin', { role: 'ADMIN' }, true],
    ['a regular user', { role: 'USER' }, false],
    ['a request without a user', undefined, false],
  ])('checks %s', (_label, user, allowed) => {
    expect(new AdminGuard().canActivate(contextFor(user))).toBe(allowed);
  });
});

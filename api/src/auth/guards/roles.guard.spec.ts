import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { JwtPayload } from '../jwt-payload.interface';
import { RolesGuard } from './roles.guard';

function buildContext(user?: JwtPayload): ExecutionContext {
  return {
    getHandler: () => undefined,
    getClass: () => undefined,
    switchToHttp: () => ({ getRequest: () => ({ user }) }),
  } as unknown as ExecutionContext;
}

describe('RolesGuard', () => {
  let reflector: Reflector;
  let guard: RolesGuard;

  beforeEach(() => {
    reflector = new Reflector();
    // Se simula directamente lo que @Roles('admin') + Reflector resolverían
    // en una ruta real, sin necesitar un controller/handler de verdad.
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(['admin']);
    guard = new RolesGuard(reflector);
  });

  it("deja pasar a un admin en una ruta con @Roles('admin')", () => {
    const context = buildContext({ sub: 2, username: 'admin@prueba.local', role: 'admin' });

    expect(guard.canActivate(context)).toBe(true);
  });

  it("lanza ForbiddenException (403) para un manager en una ruta con @Roles('admin')", () => {
    const context = buildContext({ sub: 3, username: 'manager@prueba.local', role: 'manager' });

    expect(() => guard.canActivate(context)).toThrow(ForbiddenException);
  });
});

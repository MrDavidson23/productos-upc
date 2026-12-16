import { SetMetadata } from '@nestjs/common';

export const ROLES_KEY = 'roles';

/** Marca qué roles pueden entrar a un endpoint; lo lee `RolesGuard`. */
export const Roles = (...roles: string[]) => SetMetadata(ROLES_KEY, roles);

import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';
import { JwtPayload } from '../jwt-payload.interface';

/** El usuario del token ya verificado por `JwtAuthGuard` (`request.user`). */
export const CurrentUser = createParamDecorator((_data: unknown, ctx: ExecutionContext): JwtPayload | undefined => {
  const request = ctx.switchToHttp().getRequest<Request>();
  return request.user;
});

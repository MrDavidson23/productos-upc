import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import type { Request } from 'express';
import { JwtPayload } from '../jwt-payload.interface';
// La ampliación de Express.Request con `user` (../types/express-request.d.ts)
// se aplica sola por estar dentro de src/; no hace falta importarla.

/**
 * Exige `Authorization: Bearer <token>` firmado con el JWT_SECRET del
 * servidor. 401 si falta el header, el esquema no es Bearer, el token es
 * inválido o ya expiró — nunca distingue el motivo en la respuesta.
 */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request>();
    const token = this.extractBearerToken(request);
    if (!token) {
      throw new UnauthorizedException('Token no provisto.');
    }

    try {
      request.user = await this.jwtService.verifyAsync<JwtPayload>(token, {
        secret: this.configService.getOrThrow<string>('JWT_SECRET'),
        // Fija el algoritmo esperado: sin esto, jsonwebtoken acepta cualquiera
        // de los que declare el propio token (incluido "none" en libs mal
        // configuradas); acá solo HS256 es válido, nunca lo que diga el token.
        algorithms: ['HS256'],
      });
      return true;
    } catch {
      throw new UnauthorizedException('Token inválido o expirado.');
    }
  }

  private extractBearerToken(request: Request): string | undefined {
    const header = request.headers.authorization;
    if (!header) {
      return undefined;
    }
    const [scheme, token] = header.split(' ');
    return scheme === 'Bearer' ? token : undefined;
  }
}

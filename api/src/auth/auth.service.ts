import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { UsersService } from '../users/users.service';
import { JwtPayload } from './jwt-payload.interface';

// Mensaje genérico, siempre el mismo sin importar el motivo (usuario
// inexistente o contraseña incorrecta): evita enumeración de usuarios.
// Decisión no negociable de /CLAUDE.md, contradice literalmente el criterio
// de aceptación de HU-03 (ver ia/planes/01-analisis.md #5).
const INVALID_CREDENTIALS_MESSAGE = 'Credenciales inválidas';

// Hash bcrypt de una contraseña inventada (no es ninguna credencial real) que
// se usa SOLO para comparar contra ella cuando el usuario no existe: así
// bcrypt.compare tarda lo mismo exista o no exista el correo, y el tiempo de
// respuesta no delata si un email está registrado (mejora pedida por el
// desarrollador, no estaba en ia/planes/02-plan.md).
const DUMMY_PASSWORD_HASH = '$2b$10$QlqK6LOHMK1c7H/k7xdMxe33dgtzkVZN5uvSEow3myVSCwsLeux1e';

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
  ) {}

  private async validateUser(username: string, password: string) {
    const user = await this.usersService.findByEmail(username);
    const passwordMatches = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_PASSWORD_HASH);
    return user && passwordMatches ? user : null;
  }

  async login(username: string, password: string): Promise<{ accessToken: string }> {
    const user = await this.validateUser(username, password);
    if (!user) {
      throw new UnauthorizedException(INVALID_CREDENTIALS_MESSAGE);
    }

    const payload: JwtPayload = { sub: user.id, username: user.email, role: user.role };
    const accessToken = await this.jwtService.signAsync(payload);
    return { accessToken };
  }
}

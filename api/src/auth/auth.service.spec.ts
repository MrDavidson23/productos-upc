import { Test } from '@nestjs/testing';
import { JwtService } from '@nestjs/jwt';
import { UnauthorizedException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { UsersService } from '../users/users.service';
import { AuthService } from './auth.service';

const REAL_PASSWORD = 'Admin123!';
// bcrypt real (no mockeado): es rápido para un solo hash y así la prueba
// ejercita la comparación de verdad, no una versión simulada.
const REAL_HASH = bcrypt.hashSync(REAL_PASSWORD, 10);
const USER = { id: 2, email: 'admin@prueba.local', passwordHash: REAL_HASH, role: 'admin' };

async function loginAndCaptureError(service: AuthService, username: string, password: string) {
  try {
    await service.login(username, password);
    return null;
  } catch (error) {
    return error as UnauthorizedException;
  }
}

describe('AuthService', () => {
  let service: AuthService;
  let usersService: { findByEmail: jest.Mock };
  let jwtService: { signAsync: jest.Mock };

  beforeEach(async () => {
    usersService = { findByEmail: jest.fn() };
    jwtService = { signAsync: jest.fn().mockResolvedValue('token-firmado') };

    const moduleRef = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: UsersService, useValue: usersService },
        { provide: JwtService, useValue: jwtService },
      ],
    }).compile();

    service = moduleRef.get(AuthService);
  });

  it('devuelve un accessToken con credenciales válidas', async () => {
    usersService.findByEmail.mockResolvedValue(USER);

    const result = await service.login(USER.email, REAL_PASSWORD);

    expect(result).toEqual({ accessToken: 'token-firmado' });
    expect(jwtService.signAsync).toHaveBeenCalledWith({
      sub: USER.id,
      username: USER.email,
      role: USER.role,
    });
  });

  it('usuario inexistente y contraseña incorrecta dan exactamente la misma UnauthorizedException', async () => {
    usersService.findByEmail.mockResolvedValueOnce(null); // usuario no existe
    const errorUsuarioInexistente = await loginAndCaptureError(service, 'no-existe@prueba.local', 'cualquiera');

    usersService.findByEmail.mockResolvedValueOnce(USER); // usuario sí existe
    const errorPasswordIncorrecta = await loginAndCaptureError(service, USER.email, 'password-incorrecta');

    expect(errorUsuarioInexistente).toBeInstanceOf(UnauthorizedException);
    expect(errorPasswordIncorrecta).toBeInstanceOf(UnauthorizedException);
    expect(errorUsuarioInexistente?.getStatus()).toBe(401);
    expect(errorPasswordIncorrecta?.getStatus()).toBe(401);
    expect(errorUsuarioInexistente?.message).toBe('Credenciales inválidas');
    expect(errorUsuarioInexistente?.message).toBe(errorPasswordIncorrecta?.message);
  });
});

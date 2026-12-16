import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import type { StringValue } from 'ms';
import { UsersModule } from '../users/users.module';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';

@Module({
  imports: [
    UsersModule,
    JwtModule.registerAsync({
      useFactory: (configService: ConfigService) => ({
        // HS256 es el default de @nestjs/jwt; JWT_SECRET vive solo en el
        // servidor (se ignora cualquier X-Jwt-Secret del Front, /CLAUDE.md).
        secret: configService.getOrThrow<string>('JWT_SECRET'),
        // JWT_EXPIRES_IN llega como string (p. ej. "1h") desde el .env; el
        // tipo de `expiresIn` viene de `ms`, que solo acepta un literal con
        // forma conocida, no un `string` genérico.
        signOptions: { expiresIn: configService.getOrThrow<string>('JWT_EXPIRES_IN') as StringValue },
      }),
      inject: [ConfigService],
    }),
  ],
  controllers: [AuthController],
  providers: [AuthService],
  // Se reexporta JwtModule (-> JwtService) para que otros módulos puedan usar
  // JwtAuthGuard con solo importar AuthModule, sin repetir su configuración.
  exports: [JwtModule],
})
export class AuthModule {}

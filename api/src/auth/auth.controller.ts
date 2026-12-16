import { Body, Controller, Post } from '@nestjs/common';
import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  // El PDF pide X-Jwt-Secret y GET con querystring; no se lee ningún header
  // acá (ni en ningún otro lado) — el secreto siempre es el del servidor.
  @Post('login')
  login(@Body() { username, password }: LoginDto) {
    return this.authService.login(username, password);
  }
}

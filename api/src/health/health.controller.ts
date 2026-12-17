import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { HealthService } from './health.service';

// Sin @UseGuards a propósito: HU-E2 lo pide sin autenticación, para que un
// orquestador (docker-compose, un balanceador) lo pueda consultar sin token.
@Controller('health')
export class HealthController {
  constructor(private readonly healthService: HealthService) {}

  @Get()
  async check() {
    const databaseUp = await this.healthService.isDatabaseUp();
    if (!databaseUp) {
      // Mismo filtro global que el resto de la API: al ser una HttpException,
      // el body se devuelve tal cual (ver http-exception.filter.ts), sin
      // agregar ningún detalle interno de por qué falló la conexión.
      throw new ServiceUnavailableException({ status: 'error', database: 'down' });
    }
    return { status: 'ok', database: 'up' };
  }
}

import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // CORS restringido al Front (/CLAUDE.md), no "cualquier origen" como pide
  // el PDF (ia/planes/01-analisis.md #8).
  app.enableCors({ origin: 'http://localhost:3001' });

  // whitelist: true descarta del body cualquier campo que no esté en el DTO;
  // los mensajes de class-validator (p. ej. "username should not be empty")
  // ya indican qué campo falta, sin configuración extra.
  app.useGlobalPipes(new ValidationPipe({ whitelist: true }));

  app.useGlobalFilters(new HttpExceptionFilter());

  await app.listen(process.env.PORT ?? 3000);
}
void bootstrap();

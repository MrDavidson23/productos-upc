import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus, Logger } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { Response } from 'express';

/**
 * Las excepciones "esperadas" (HttpException: 400/401/403/404/...) pasan tal
 * cual, con su propio código y cuerpo — ya son claras por sí mismas.
 *
 * Todo lo demás (un error que no se anticipó) se convierte en un 500
 * genérico con un `traceId`. El detalle completo (stack) solo va al log,
 * etiquetado con ese mismo `traceId`, para que soporte lo pueda buscar sin
 * que el cliente de la API vea nada interno (/CLAUDE.md, ia/planes/01-analisis.md #7).
 */
@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger('UnhandledException');

  catch(exception: unknown, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<Response>();

    if (exception instanceof HttpException) {
      response.status(exception.getStatus()).json(exception.getResponse());
      return;
    }

    const traceId = randomUUID();
    const detail = exception instanceof Error ? exception.stack : String(exception);
    this.logger.error(`traceId=${traceId} ${detail}`);

    response.status(HttpStatus.INTERNAL_SERVER_ERROR).json({
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      message: 'Ocurrió un error inesperado. Si persiste, contactá a soporte con este traceId.',
      traceId,
    });
  }
}

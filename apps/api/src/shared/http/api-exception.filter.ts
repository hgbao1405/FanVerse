import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus } from '@nestjs/common';
import { Request, Response } from 'express';
import { StructuredLogger } from '../logging/structured-logger';

@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  constructor(private readonly logger: StructuredLogger) {}

  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const request = http.getRequest<Request>();
    const response = http.getResponse<Response>();
    const requestId = String(request.headers['x-request-id'] ?? 'unknown');
    const status =
      exception instanceof HttpException ? exception.getStatus() : HttpStatus.INTERNAL_SERVER_ERROR;
    const payload = exception instanceof HttpException ? exception.getResponse() : undefined;
    const detail = status >= 500 ? 'An unexpected error occurred.' : getDetail(payload);
    const code = status >= 500 ? 'INTERNAL_ERROR' : `HTTP_${status}`;

    if (status >= 500) {
      this.logger.error(
        { requestId, method: request.method, statusCode: status },
        undefined,
        'ExceptionFilter',
      );
    }

    response.status(status).json({
      status,
      code,
      title: status >= 500 ? 'Internal Server Error' : 'Request Error',
      detail,
      requestId,
    });
  }
}

function getDetail(payload: string | object | undefined): string {
  if (typeof payload === 'string') return payload;
  if (payload && typeof payload === 'object' && 'message' in payload) {
    const message = payload.message;
    return Array.isArray(message) ? message.join('; ') : String(message);
  }
  return 'The request could not be completed.';
}

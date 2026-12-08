import {
  CallHandler,
  ExecutionContext,
  Injectable,
  Logger,
  NestInterceptor,
} from '@nestjs/common';
import type { Response } from 'express';
import { finalize, type Observable } from 'rxjs';

import type { RequestWithContext } from '../middleware/request-context.middleware.js';

@Injectable()
export class RequestLoggingInterceptor implements NestInterceptor {
  private readonly logger = new Logger(RequestLoggingInterceptor.name);

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const httpContext = context.switchToHttp();
    const request = httpContext.getRequest<RequestWithContext>();
    const response = httpContext.getResponse<Response>();

    const startedAt = performance.now();

    return next.handle().pipe(
      finalize(() => {
        const durationMs = Number((performance.now() - startedAt).toFixed(2));

        const logData = {
          requestId: request.requestId,
          method: request.method,
          path: request.path,
          statusCode: response.statusCode,
          durationMs,
        };

        if (response.statusCode >= 500) {
          this.logger.error(JSON.stringify(logData));
        } else if (response.statusCode >= 400) {
          this.logger.warn(JSON.stringify(logData));
        } else {
          this.logger.log(JSON.stringify(logData));
        }
      }),
    );
  }
}

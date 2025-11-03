import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
} from '@nestjs/common';
import { Observable, map } from 'rxjs';
import { ApiResponse } from './response-handler';
import { HttpStatusCode } from './http-status-codes';

@Injectable()
export class ResponseInterceptor<T> implements NestInterceptor<T, ApiResponse<T>> {
  intercept(context: ExecutionContext, next: CallHandler): Observable<ApiResponse<T>> {
    return next.handle().pipe(
      map((data) => {
        // Si ya es una respuesta estructurada, devolverla tal como está
        if (data && typeof data === 'object' && 'success' in data) {
          return data;
        }
        
        // Si no, envolver en la estructura estándar
        return {
          success: true,
          data,
          status: HttpStatusCode.OK,
          message: 'Operation successful',
        };
      }),
    );
  }
}

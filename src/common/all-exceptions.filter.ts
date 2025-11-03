import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { ApiResponse } from './response-handler';
import { ApiError } from './errors';
import { DateTimeHelper } from './constants/datetime.constants';
import { AuditLogService } from '../services/audit-log.service';
import { v4 as uuidv4 } from 'uuid';
import { RequestType, AuditLevel } from '../dto/audit-log.dto';
import { RateLimitInterceptor } from './interceptors/rate-limit.interceptor';

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  constructor(private readonly rateLimitInterceptor: RateLimitInterceptor) {}

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    // Generar request ID para tracking
    const requestId = uuidv4();

    // Extraer IP del cliente
    const clientIp = this.getClientIp(request);

    // Log de la request para errores (especialmente 404s que no pasan por el interceptor)
    this.logErrorRequest(request, clientIp, requestId, exception);

    // Si es un error 404, rastrear como actividad sospechosa
    if (exception instanceof HttpException && exception.getStatus() === 404) {
      try {
        // Detectar si es un intento a endpoints de API (más sospechoso)
        const isApiEndpointAttempt = this.isApiEndpointAttempt(request.url);
        
        if (isApiEndpointAttempt) {
          // Para endpoints de API, agregar múltiples puntos sospechosos
          this.rateLimitInterceptor.trackSuspiciousActivity(clientIp);
          this.rateLimitInterceptor.trackSuspiciousActivity(clientIp); // Doble peso para API endpoints
          this.logger.warn(`Actividad sospechosa (API endpoint inexistente) desde IP ${clientIp}: ${request.method} ${request.url}`);
        } else {
          // Para otros 404s, usar el tracking normal
          this.rateLimitInterceptor.trackSuspiciousActivity(clientIp);
          this.logger.warn(`Actividad sospechosa detectada desde IP ${clientIp}: ${request.method} ${request.url}`);
        }
      } catch (trackError) {
        this.logger.error('Error tracking suspicious activity:', trackError);
      }
    }

    let status: number;
    let message: string;
    let error: any;

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const errorResponse = exception.getResponse();
      
      // Verificar si es un error de validación en el endpoint start-acv
      const isStartACVValidationError = request.url?.includes('/cavali/start-acv') && 
                                      status === 400 && 
                                      Array.isArray((errorResponse as any).message);
      
      if (isStartACVValidationError) {
        // Formatear error de validación para start-acv
        const validationMessages = (errorResponse as any).message;
        const validationErrors = validationMessages.map((msg: string) => ({
          cid: 'validation',
          message: msg
        }));
        
        // Extraer información del request para el audit log
        const requestBody = request.body || {};
        const invoiceCount = requestBody.invoices?.length || 0;
        
        const startACVErrorResponse = {
          success: false,
          message: 'Error de validación en los datos de entrada',
          status: 400,
          data: {
            auditLogId: DateTimeHelper.generateProcessNumber().toString(),
            internalSuccess: false,
            idProceso: 0,
            invoiceCount: invoiceCount,
            failedInvoices: validationErrors.length,
            errors: validationErrors
          }
        };
        
        this.logger.error(
          `${request.method} ${request.url} - ${status} - Error de validación en start-acv`,
          exception instanceof Error ? exception.stack : exception,
        );
        
        response.status(status).json(startACVErrorResponse);
        return;
      }
      
      if (typeof errorResponse === 'object' && errorResponse !== null) {
        message = (errorResponse as any).message ?? exception.message;
        
        // Para errores de validación, crear un arreglo de errores
        if (Array.isArray((errorResponse as any).message)) {
          error = {
            type: (errorResponse as any).error || exception.name,
            details: (errorResponse as any).message
          };
        } else {
          error = {
            type: (errorResponse as any).error || exception.name,
            details: [message]
          };
        }
      } else {
        message = errorResponse as string;
        error = {
          type: exception.name,
          details: [message]
        };
      }
    } else if (exception instanceof ApiError) {
      status = exception.status;
      message = exception.message;
      error = exception.error;
    } else {
      status = HttpStatus.INTERNAL_SERVER_ERROR;
      message = 'Error interno del servidor';
      error = {
        type: 'InternalServerError',
        details: ['Ocurrió un error inesperado']
      };
    }

    const errorResponse: ApiResponse<null> = {
      success: false,
      status,
      message,
      data: null,
      error: process.env.NODE_ENV === 'development' ? error : undefined,
    };

    this.logger.error(
      `${request.method} ${request.url} - ${status} - ${message}`,
      exception instanceof Error ? exception.stack : exception,
    );

    response.status(status).json(errorResponse);
  }

  private getClientIp(request: Request): string {
    const forwardedFor = request.headers['x-forwarded-for'];
    const realIp = request.headers['x-real-ip'];
    const clientIp = request.socket?.remoteAddress;

    if (forwardedFor) {
      return Array.isArray(forwardedFor) ? forwardedFor[0] : forwardedFor.split(',')[0];
    }
    if (realIp) {
      return Array.isArray(realIp) ? realIp[0] : realIp;
    }
    return clientIp || 'unknown';
  }

  private async logErrorRequest(request: Request, clientIp: string, requestId: string, exception: unknown): Promise<void> {
    try {
      const requestData = {
        requestId,
        method: request.method,
        url: request.url,
        clientIp,
        userAgent: request.headers['user-agent'] || 'unknown',
        timestamp: new Date().toISOString(),
        headers: this.sanitizeHeaders(request.headers),
        body: this.sanitizeBody(request.body),
        query: request.query,
        error: {
          type: exception instanceof Error ? exception.constructor.name : 'UnknownError',
          message: exception instanceof Error ? exception.message : JSON.stringify(exception),
          stack: exception instanceof Error ? exception.stack : undefined
        }
      };

      // Log detallado para debugging (sin circular references)
      this.logger.log(
        `[ERROR_REQUEST] ${request.method} ${request.url} | IP: ${clientIp} | RequestID: ${requestId} | Error: ${requestData.error.type}`
      );

    } catch (logError) {
      this.logger.error('Error logging request in exception filter:', logError);
    }
  }

  private sanitizeHeaders(headers: any): any {
    const sanitized = { ...headers };
    const sensitiveHeaders = ['authorization', 'cookie', 'x-api-key', 'x-auth-token'];
    
    sensitiveHeaders.forEach(header => {
      if (sanitized[header]) {
        sanitized[header] = '[REDACTED]';
      }
    });
    
    return sanitized;
  }

  private sanitizeBody(body: any): any {
    if (!body) return {};
    
    try {
      // Crear una copia limpia sin referencias circulares
      const sanitized = JSON.parse(JSON.stringify(body, (key, value) => {
        // Filtrar campos sensibles
        const sensitiveFields = ['password', 'token', 'secret', 'key', 'authorization'];
        if (sensitiveFields.some(field => key.toLowerCase().includes(field))) {
          return '[REDACTED]';
        }
        return value;
      }));
      
      return sanitized;
    } catch (error) {
      return { error: 'Could not serialize body due to circular reference' };
    }
  }

  private getRequestType(url: string): RequestType {
    if (url.includes('/cavali/start-acv')) return RequestType.START_ACV;
    if (url.includes('/cavali/transfer-accountant')) return RequestType.TRANSFER_ACCOUNTANT;
    if (url.includes('/cavali/add-invoice-conformity')) return RequestType.ADD_INVOICE_CONFORMITY;
    if (url.includes('/cavali/get-sunat-invoice')) return RequestType.GET_SUNAT_INVOICE;
    if (url.includes('/cavali/get-process')) return RequestType.GET_PROCESS;
    if (url.includes('/cavali/redeem')) return RequestType.REDEEM;
    if (url.includes('/webhook')) return RequestType.WEBHOOK;
    if (url.includes('/auth')) return RequestType.AUTH;
    return RequestType.OTHER;
  }

  private isApiEndpointAttempt(url: string): boolean {
    // Detectar si es un intento a endpoints de API conocidos o variaciones
    const apiPatterns = [
      /^\/api\//i,
      /^\/cavali\//i,
      /^\/auth\//i,
      /^\/webhook/i,
      /^\/admin/i,
      // Variaciones comunes de endpoints existentes
      /\/add-invoice-conformity/i,
      /\/transfer-accountant/i,
      /\/start-acv/i,
      /\/get-sunat-invoice/i,
      /\/get-process/i,
      /\/redeem/i,
      // Patrones de reconocimiento de APIs
      /\/login/i,
      /\/register/i,
      /\/users/i,
      /\/config/i,
      /\/status/i,
      /\/health/i,
      /\/docs/i,
      // Extensiones sospechosas
      /\.(php|asp|aspx|jsp|cgi)$/i,
      // Métodos de API comunes
      /\/create/i,
      /\/update/i,
      /\/delete/i,
      /\/list/i,
      /\/get/i,
      /\/post/i,
      /\/put/i,
      /\/patch/i
    ];

    return apiPatterns.some(pattern => pattern.test(url));
  }
}

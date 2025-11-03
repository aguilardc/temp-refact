import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
  Logger,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { tap, catchError } from 'rxjs/operators';
import { Request, Response } from 'express';

@Injectable()
export class RequestLoggingInterceptor implements NestInterceptor {
  private readonly logger = new Logger(RequestLoggingInterceptor.name);

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const request = context.switchToHttp().getRequest<Request>();
    const response = context.switchToHttp().getResponse<Response>();
    
    const startTime = Date.now();
    const requestId = this.generateRequestId();
    
    // Información básica del request
    const requestInfo = {
      requestId,
      timestamp: new Date().toISOString(),
      method: request.method,
      url: request.url,
      originalUrl: request.originalUrl,
      path: request.route?.path || request.path,
      params: request.params,
      query: request.query,
      
      // Información de red y cliente
      ip: this.getClientIP(request),
      userAgent: request.get('User-Agent'),
      referer: request.get('Referer'),
      origin: request.get('Origin'),
      host: request.get('Host'),
      
      // Headers (filtrados por seguridad)
      headers: this.filterSensitiveHeaders(request.headers),
      
      // Información del body (limitado por seguridad y tamaño)
      body: this.sanitizeBody(request.body),
      
      // Información adicional
      protocol: request.protocol,
      secure: request.secure,
      xhr: request.xhr,
      contentType: request.get('Content-Type'),
      contentLength: request.get('Content-Length'),
    };

    // Log del request entrante
    this.logger.log(`🔵 INCOMING REQUEST [${requestId}]`, {
      ...requestInfo,
      message: `${request.method} ${request.url} from ${requestInfo.ip}`
    });

    // Si es un endpoint que no existe, log adicional
    if (!request.route) {
      this.logger.warn(`⚠️  UNKNOWN ENDPOINT [${requestId}]`, {
        ...requestInfo,
        warning: 'Endpoint no encontrado en las rutas definidas'
      });
    }

    return next.handle().pipe(
      tap((responseData) => {
        const endTime = Date.now();
        const duration = endTime - startTime;
        
        // Información de la respuesta
        const responseInfo = {
          requestId,
          statusCode: response.statusCode,
          statusMessage: response.statusMessage,
          duration: `${duration}ms`,
          responseSize: this.getResponseSize(responseData),
          responseHeaders: this.filterSensitiveHeaders(response.getHeaders()),
        };

        this.logger.log(`🟢 SUCCESSFUL RESPONSE [${requestId}]`, {
          ...responseInfo,
          message: `${request.method} ${request.url} - ${response.statusCode} (${duration}ms)`
        });
      }),
      catchError((error) => {
        const endTime = Date.now();
        const duration = endTime - startTime;
        
        // Información del error
        const errorInfo = {
          requestId,
          statusCode: error.status || response.statusCode || 500,
          duration: `${duration}ms`,
          error: {
            name: error.name,
            message: error.message,
            stack: error.stack,
          },
        };

        this.logger.error(`🔴 ERROR RESPONSE [${requestId}]`, {
          ...errorInfo,
          message: `${request.method} ${request.url} - ERROR ${errorInfo.statusCode} (${duration}ms)`,
          originalRequest: requestInfo
        });

        throw error;
      })
    );
  }

  /**
   * Obtiene la IP real del cliente considerando proxies y load balancers
   */
  private getClientIP(request: Request): string {
    const xForwardedFor = request.get('X-Forwarded-For');
    const xRealIP = request.get('X-Real-IP');
    const xClientIP = request.get('X-Client-IP');
    const cfConnectingIP = request.get('CF-Connecting-IP'); // Cloudflare
    
    if (xForwardedFor) {
      // X-Forwarded-For puede contener múltiples IPs separadas por coma
      return xForwardedFor.split(',')[0].trim();
    }
    
    if (xRealIP) return xRealIP;
    if (xClientIP) return xClientIP;
    if (cfConnectingIP) return cfConnectingIP;
    
    return request.ip || request.socket.remoteAddress || 'unknown';
  }

  /**
   * Filtra headers sensibles para logging seguro
   */
  private filterSensitiveHeaders(headers: any): any {
    const sensitiveHeaders = [
      'authorization',
      'cookie',
      'x-api-key',
      'x-auth-token',
      'authentication',
      'proxy-authorization',
      'x-access-token',
      'x-refresh-token'
    ];

    const filteredHeaders = { ...headers };
    
    sensitiveHeaders.forEach(header => {
      if (filteredHeaders[header]) {
        filteredHeaders[header] = '[REDACTED]';
      }
    });

    return filteredHeaders;
  }

  /**
   * Sanitiza el body del request para logging seguro
   */
  private sanitizeBody(body: any): any {
    if (!body) return body;

    const sanitized = { ...body };
    const sensitiveFields = [
      'password',
      'token',
      'secret',
      'key',
      'authorization',
      'auth',
      'credential',
      'pin',
      'ssn',
      'creditCard',
      'cvv'
    ];

    // Función recursiva para sanitizar objetos anidados
    const sanitizeObject = (obj: any): any => {
      if (Array.isArray(obj)) {
        return obj.map(item => sanitizeObject(item));
      }
      
      if (obj && typeof obj === 'object') {
        const sanitizedObj = { ...obj };
        Object.keys(sanitizedObj).forEach(key => {
          const lowerKey = key.toLowerCase();
          if (sensitiveFields.some(field => lowerKey.includes(field))) {
            sanitizedObj[key] = '[REDACTED]';
          } else if (typeof sanitizedObj[key] === 'object') {
            sanitizedObj[key] = sanitizeObject(sanitizedObj[key]);
          }
        });
        return sanitizedObj;
      }
      
      return obj;
    };

    return sanitizeObject(sanitized);
  }

  /**
   * Calcula el tamaño aproximado de la respuesta
   */
  private getResponseSize(responseData: any): string {
    if (!responseData) return '0 bytes';
    
    try {
      const jsonString = JSON.stringify(responseData);
      const bytes = new Blob([jsonString]).size;
      
      if (bytes < 1024) return `${bytes} bytes`;
      if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(2)} KB`;
      return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
    } catch {
      return 'unknown';
    }
  }

  /**
   * Genera un ID único para el request
   */
  private generateRequestId(): string {
    return `req_${Date.now()}_${Math.random().toString(36).substring(2, 11)}`;
  }
}

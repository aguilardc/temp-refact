import { Injectable, Logger } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { firstValueFrom } from 'rxjs';
import { AuditLogService } from '../../services/audit-log.service';
import { AuditLevel, RequestType } from '../../dto/audit-log.dto';
import { 
  CAVALI_CONFIG, 
  CAVALI_HEADERS, 
  CAVALI_ENV_VARS
} from '../constants/cavali.constants';
import {
  AUDIT_LEVELS,
  AUDIT_ACTIONS,
  AUDIT_CATEGORIES,
  AUDIT_SOURCES
} from '../constants/audit.constants';
import { HTTP_HEADERS, SENSITIVE_HEADERS, maskSensitiveData } from '../constants/http.constants';
import { DateTimeHelper } from '../constants/datetime.constants';

import { 
  IntegrationConfig, 
  IntegrationHeaders, 
  IntegrationRequest, 
  IntegrationResponse, 
  IntegrationError 
} from '../interfaces/integration.interface';

@Injectable()
export abstract class BaseIntegrationService {
  protected readonly logger: Logger;
  protected readonly config: IntegrationConfig;
  protected readonly serviceName: string;

  constructor(
    protected readonly httpService: HttpService,
    protected readonly configService: ConfigService,
    protected readonly auditLogService: AuditLogService,
    serviceName: string
  ) {
    this.logger = new Logger(serviceName);
    this.serviceName = serviceName;
    this.config = this.buildConfig();
  }

  protected buildConfig(): IntegrationConfig {
    return {
      tokenUrl: this.configService.get<string>(CAVALI_ENV_VARS.TOKEN_URL, CAVALI_CONFIG.ENVIRONMENTS.QAE),
      baseUrl: this.configService.get<string>(CAVALI_ENV_VARS.BASE_URL, CAVALI_CONFIG.ENVIRONMENTS.QAE),
      apiKey: this.configService.get<string>(CAVALI_ENV_VARS.API_KEY, ''),
      timeout: this.configService.get<number>(CAVALI_ENV_VARS.TIMEOUT, CAVALI_CONFIG.TIMEOUT),
      retryAttempts: this.configService.get<number>(CAVALI_ENV_VARS.RETRY_ATTEMPTS, CAVALI_CONFIG.RETRY_ATTEMPTS),
      retryDelay: CAVALI_CONFIG.RETRY_DELAY,
    };
  }

  protected createHeaders(customHeaders?: IntegrationHeaders): IntegrationHeaders {
    const baseHeaders = {
      ...CAVALI_HEADERS.DEFAULT,
      [HTTP_HEADERS.X_API_KEY]: this.config.apiKey,
    };

    return { ...baseHeaders, ...customHeaders };
  }

  protected createMaskedHeaders(headers: IntegrationHeaders): IntegrationHeaders {
    const masked = { ...headers };
    
    SENSITIVE_HEADERS.forEach(sensitiveHeader => {
      Object.keys(masked).forEach(key => {
        const lowerKey = key.toLowerCase();
        if (lowerKey === sensitiveHeader.toLowerCase() || 
            lowerKey.includes(sensitiveHeader.toLowerCase())) {
          masked[key] = '[REDACTED]';
        }
      });
    });

    return masked;
  }

  protected async makeRequest<TRequest = any, TResponse = any>(
    request: IntegrationRequest<TRequest>
  ): Promise<IntegrationResponse<TResponse>> {
    const startTime = Date.now();
    const requestId = this.generateRequestId();
    
    try {
      this.logger.debug(`[${requestId}] Making ${request.method} request to ${request.endpoint}`);
      
      const headers = this.createHeaders(request.headers);
      const url = `${this.config.baseUrl}${request.endpoint}`;
      
      this.logger.debug(`[${requestId}] Headers:`, this.createMaskedHeaders(headers));
      
      const response = await firstValueFrom(
        this.httpService.request({
          method: request.method,
          url,
          data: request.data,
          headers,
          params: request.params,
          timeout: this.config.timeout,
        })
      );

      const duration = Date.now() - startTime;
      
      this.logger.log(`[${requestId}] Request successful in ${duration}ms`);
      
      return {
        success: true,
        data: response.data,
        status: response.status,
        message: 'Request successful',
        headers: response.headers as IntegrationHeaders,
        duration,
      };

    } catch (error) {
      const duration = Date.now() - startTime;
      
      this.logger.error(`[${requestId}] Request failed in ${duration}ms:`, error.message);
      
      throw this.createIntegrationError(error, requestId);
    }
  }

  protected async makeRequestWithRetry<TRequest = any, TResponse = any>(
    request: IntegrationRequest<TRequest>
  ): Promise<IntegrationResponse<TResponse>> {
    let lastError: any;
    
    for (let attempt = 1; attempt <= this.config.retryAttempts; attempt++) {
      try {
        return await this.makeRequest<TRequest, TResponse>(request);
      } catch (error) {
        lastError = error;
        
        if (attempt < this.config.retryAttempts) {
          this.logger.warn(`Request failed, retrying in ${this.config.retryDelay}ms (attempt ${attempt}/${this.config.retryAttempts})`);
          await this.delay(this.config.retryDelay);
        }
      }
    }
    
    throw lastError;
  }

  protected createIntegrationError(error: any, requestId?: string): IntegrationError {
    return {
      code: error.response?.data?.code || error.code || 'INTEGRATION_ERROR',
      message: error.response?.data?.message || error.message || 'Integration request failed',
      status: error.response?.status || 500,
      details: {
        requestId,
        service: this.serviceName,
        originalError: error.response?.data || error.message,
      },
      timestamp: DateTimeHelper.now().toISOString(),
    };
  }

  protected generateRequestId(): string {
    return `${this.serviceName}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  protected delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  protected async createAuditLog(
    action: string,
    category: string,
    message: string,
    metadata?: Record<string, any>,
    level: AuditLevel = AuditLevel.INFO
  ): Promise<void> {
    try {
      await this.auditLogService.createAuditLog({
        userId: 'system',
        route: `/${this.serviceName}`,
        method: 'INTEGRATION',
        ip: '127.0.0.1',
        requestType: RequestType.OTHER,
        clientHeaders: JSON.stringify({}),
        clientBody: JSON.stringify({ action, category }),
        finalResponse: JSON.stringify({ message }),
        level,
        message,
        metadata: JSON.stringify({
          service: this.serviceName,
          action,
          category,
          source: AUDIT_SOURCES.INTEGRATION,
          ...metadata,
        }),
      });
    } catch (error) {
      this.logger.error('Failed to create audit log:', error);
    }
  }

  abstract validateRequest(data: any): Promise<boolean>;
  abstract transformRequest(data: any): any;
  abstract transformResponse(data: any): any;
  abstract handleError(error: IntegrationError): IntegrationError;
} 
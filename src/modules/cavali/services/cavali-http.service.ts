import { Injectable, Logger } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { firstValueFrom } from 'rxjs';
import { CavaliRequestConfig, CavaliResponse, CavaliRequestMetrics } from '../interfaces/cavali-request.interface';
import { CavaliAuthService } from './cavali-auth.service';
import { CavaliError, ValidationError } from '../../../common/errors';
import { HttpStatusCode } from '../../../common/http-status-codes';
import { CAVALI_HEADERS, CAVALI_ENV_VARS, CAVALI_DEFAULT_URLS } from '../constants';

/**
 * Servicio base para realizar peticiones HTTP a Cavali de forma estandarizada
 */
@Injectable()
export class CavaliHttpService {
  private readonly logger = new Logger(CavaliHttpService.name);
  private readonly baseUrl: string;
  private readonly defaultApiKey: string;

  constructor(
    private readonly httpService: HttpService,
    private readonly configService: ConfigService,
    private readonly authService: CavaliAuthService,
  ) {
    this.baseUrl = this.configService.get<string>(CAVALI_ENV_VARS.BASE_URL, CAVALI_DEFAULT_URLS.QAE);
    this.defaultApiKey = this.configService.get<string>(CAVALI_ENV_VARS.API_KEY);
  }

  /**
   * Realiza una petición HTTP estandarizada a Cavali
   */
  async makeRequest<T = any>(config: CavaliRequestConfig): Promise<CavaliResponse<T>> {
    const metrics = this.startMetrics(config);
    
    try {
      // 1. Validar datos si hay validator
      const validatedData = config.validator ? config.validator(config.data) : config.data;
      
      // 2. Obtener token si requiere autenticación
      const accessToken = await this.resolveAccessToken(config);
      
      // 3. Preparar headers
      const headers = this.prepareHeaders(accessToken);
      
      this.logger.log(`[HEADERS] ${JSON.stringify(headers)}`);
      
      // 4. Log de inicio
      this.logRequestStart(config, validatedData);
      
      // 5. Realizar petición
      const response = await this.executeHttpRequest(config, validatedData, headers);
      
      // 6. Validar respuesta
      this.validateResponse(response);
      
      // 7. Log de éxito y métricas
      this.logRequestSuccess(config, response, metrics);
      
      return {
        success: true,
        data: response.data,
        status: response.status,
        message: config.logMessage || 'Petición exitosa',
        rawResponse: response.data,
      };

    } catch (error) {
      this.logRequestError(config, error, metrics);
      throw this.handleError(error, config);
    }
  }

  private startMetrics(config: CavaliRequestConfig): CavaliRequestMetrics {
    return {
      startTime: Date.now(),
      endpoint: config.endpoint,
      method: config.method,
      success: false,
    };
  }

  private async resolveAccessToken(config: CavaliRequestConfig): Promise<string | undefined> {
    if (config.requiresAuth === false) return undefined;
    
    // Intentar usar token proporcionado o del cache
    return config.accessToken || await this.authService.getValidToken();
  }

  private prepareHeaders(accessToken?: string): Record<string, string> {
    const authHeaders = this.authService.createAuthHeaders(this.defaultApiKey, accessToken);
    return {
      ...authHeaders,
      ...CAVALI_HEADERS.DEFAULT,
    };
  }

  private logRequestStart(config: CavaliRequestConfig, data: any): void {
    const logMessage = config.logMessage || `Enviando ${config.method} a ${config.endpoint}`;
    this.logger.log(logMessage);
    
    this.logger.debug(`${config.method} URL: ${this.baseUrl}${config.endpoint}`);
    this.logger.debug(`${config.method} - Payload:`, JSON.stringify(data, null, 2));
  }

  private async executeHttpRequest(config: CavaliRequestConfig, data: any, headers: Record<string, string>) {
    const url = `${this.baseUrl}${config.endpoint}`;
    
    switch (config.method) {
      case 'GET':
        return await firstValueFrom(this.httpService.get(url, { headers }));
      case 'POST':
        return await firstValueFrom(this.httpService.post(url, data, { headers }));
      case 'PUT':
        return await firstValueFrom(this.httpService.put(url, data, { headers }));
      case 'DELETE':
        return await firstValueFrom(this.httpService.delete(url, { headers }));
      default:
        throw new Error(`Método HTTP no soportado: ${config.method}`);
    }
  }

  private validateResponse(response: any): void {
    if (!this.isSuccessStatusCode(response.status)) {
      throw new CavaliError(
        response.data?.message ?? `Petición falló con status ${response.status}`,
        response.status,
        response.data
      );
    }

    this.validateCavaliResultCode(response.data);
  }

  private isSuccessStatusCode(statusCode: number): boolean {
    return statusCode >= 200 && statusCode < 300;
  }

  private validateCavaliResultCode(responseData: any): void {
    if (!responseData) return;

    const resultCode = responseData.resultCode ?? responseData.addInvoiceInformationResponse?.resultCode;
    
    if (resultCode !== undefined && resultCode !== '0' && resultCode !== 0) {
      this.logger.error(`Cavali returned error resultCode: ${resultCode}`, responseData);
      throw new CavaliError(
        'Información o datos incorrectos',
        HttpStatusCode.BAD_REQUEST,
        responseData
      );
    }
  }

  private logRequestSuccess(config: CavaliRequestConfig, response: any, metrics: CavaliRequestMetrics): void {
    metrics.duration = Date.now() - metrics.startTime;
    metrics.success = true;

    this.logger.log(`${config.method} - ${config.logMessage || 'Petición'} exitosa`);
    this.logger.debug(`Cavali response status: ${response.status}`);
    this.logger.debug(`Request duration: ${metrics.duration}ms`);
  }

  private logRequestError(config: CavaliRequestConfig, error: any, metrics: CavaliRequestMetrics): void {
    metrics.duration = Date.now() - metrics.startTime;

    this.logger.error(`${config.method} - Error en ${config.endpoint}:`, error.message);
    this.logger.error(`Request duration before error: ${metrics.duration}ms`);
    this.logger.error('Error code:', error.code);
    this.logger.error('Error status:', error.response?.status);
    this.logger.error('Error response:', JSON.stringify(error.response?.data, null, 2));
  }

  private handleError(error: any, config: CavaliRequestConfig): Error {
    // Si es un error de validación, propagarlo directamente
    if (error.name === 'ValidationError' || error.constructor.name === 'ValidationError') {
      return error;
    }

    // Si es timeout
    if (error.code === 'ECONNABORTED') {
      this.logger.error(`Timeout detectado en ${config.endpoint}`);
    }

    return new CavaliError(
      error.response?.data?.message ?? error.message ?? `Error en ${config.endpoint}`,
      error.response?.status ?? HttpStatusCode.INTERNAL_SERVER_ERROR,
      error.response?.data ?? error
    );
  }
}

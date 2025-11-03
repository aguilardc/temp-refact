import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { CavaliAuthTokens } from '../interfaces/cavali-request.interface';
import { CAVALI_ENV_VARS, CAVALI_DEFAULT_URLS } from '../constants';
import { HTTP_HEADERS } from '../../../common/constants/http.constants';

/**
 * Servicio para manejar la autenticación con Cavali de forma centralizada
 */
@Injectable()
export class CavaliAuthService {
  private readonly logger = new Logger(CavaliAuthService.name);
  private tokenCache: CavaliAuthTokens | null = null;
  private readonly TOKEN_EXPIRY_BUFFER = 5 * 60 * 1000; // 5 minutos antes de expirar

  constructor(private readonly configService: ConfigService) {}

  /**
   * Obtiene un token válido, reutilizando el cache si es posible
   */
  async getValidToken(): Promise<string> {
    if (this.isTokenValid()) {
      this.logger.debug('Reutilizando token en cache');
      return this.tokenCache!.accessToken;
    }

    this.logger.debug('Token expirado o no existe, obteniendo nuevo token');
    // Aquí iría la lógica de login que está en CavaliService
    // Por ahora retornamos null para que use el flujo existente
    return null;
  }

  /**
   * Invalida el token en cache
   */
  invalidateToken(): void {
    this.logger.debug('Invalidando token en cache');
    this.tokenCache = null;
  }

  /**
   * Almacena el token en cache con tiempo de expiración
   */
  cacheToken(accessToken: string, expiresIn?: number): void {
    const expiresAt = expiresIn 
      ? new Date(Date.now() + (expiresIn * 1000) - this.TOKEN_EXPIRY_BUFFER)
      : new Date(Date.now() + (3600 * 1000) - this.TOKEN_EXPIRY_BUFFER); // 1 hora por defecto

    this.tokenCache = { accessToken, expiresAt };
    this.logger.debug(`Token cacheado hasta: ${expiresAt.toISOString()}`);
  }

  /**
   * Crea headers de autenticación estandarizados
   */
  createAuthHeaders(apiKey: string, accessToken?: string): Record<string, string> {
    const headers: Record<string, string> = {
      [HTTP_HEADERS.X_API_KEY]: apiKey,
    };

    if (accessToken) {
      headers[HTTP_HEADERS.AUTHORIZATION] = `Bearer ${accessToken}`;
    }

    return headers;
  }

  /**
   * Crea headers enmascarados para logging
   */
  createMaskedHeaders(headers: Record<string, any>): Record<string, any> {
    const masked = { ...headers };
    if (masked[HTTP_HEADERS.X_API_KEY]) {
      masked[HTTP_HEADERS.X_API_KEY] = '[REDACTED]';
    }
    if (masked[HTTP_HEADERS.AUTHORIZATION]) {
      masked[HTTP_HEADERS.AUTHORIZATION] = 'Bearer [REDACTED]';
    }
    return masked;
  }

  private isTokenValid(): boolean {
    if (!this.tokenCache) return false;
    
    const now = new Date();
    return this.tokenCache.expiresAt ? now < this.tokenCache.expiresAt : true;
  }
}

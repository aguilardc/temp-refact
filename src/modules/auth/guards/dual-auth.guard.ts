import { Injectable, CanActivate, ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { ApiKeyService } from '../../../services/api-key.service';
import { AuthService } from '../auth.service';

@Injectable()
export class DualAuthGuard implements CanActivate {
  constructor(
    private readonly apiKeyService: ApiKeyService,
    private readonly authService: AuthService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const authHeader = request.headers.authorization;
    const apiKey = request.headers['x-api-key'] || request.headers['X-API-Key'];

    // AMBOS son obligatorios
    if (!authHeader || !authHeader.startsWith('Basic ')) {
      throw new UnauthorizedException('Basic Auth is required in Authorization header');
    }

    if (!apiKey) {
      throw new UnauthorizedException('API Key is required in X-API-Key header');
    }

    // Validar Basic Auth
    const basicAuthValid = await this.validateBasicAuth(request, authHeader);
    if (!basicAuthValid) {
      throw new UnauthorizedException('Invalid Basic Auth credentials');
    }

    // Validar API Key
    const apiKeyValid = await this.validateApiKey(request, apiKey);
    if (!apiKeyValid) {
      throw new UnauthorizedException('Invalid API Key or IP/domain not allowed');
    }

    // Solo si AMBOS son válidos, se permite el acceso
    return true;
  }

  private async validateBasicAuth(request: any, authHeader: string): Promise<boolean> {
    try {
      const token = authHeader.split(' ')[1];
      const user = await this.authService.validateBasicAuthToken(token);
      
      if (!user) {
        return false;
      }

      request.user = user;
      request.authMethod = 'dual'; // Indicamos que es autenticación dual
      return true;
    } catch (error) {
      return false;
    }
  }

  private async validateApiKey(request: any, apiKey: string): Promise<boolean> {
    const clientIp = request.ip ?? request.connection.remoteAddress ?? request.socket.remoteAddress;
    const clientDomain = request.headers.host ?? request.get('host') ?? request.hostname;
    
    const validationResult = await this.apiKeyService.validateApiKey(apiKey, clientIp, clientDomain);
    
    console.log('🔑 Resultado validación API Key (Dual Auth):', {
      isValid: validationResult.isValid,
      isIpBlocked: validationResult.isIpBlocked,
      isInactive: validationResult.isInactive,
      error: validationResult.error
    });
    
    if (!validationResult.isValid) {
      return false;
    }

    request.apiKey = validationResult.apiKey;
    return true;
  }
}

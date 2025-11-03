import { Injectable, CanActivate, ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { ApiKeyService } from '../../../services/api-key.service';
import { AuthService } from '../auth.service';

@Injectable()
export class HybridAuthGuard implements CanActivate {
  constructor(
    private readonly apiKeyService: ApiKeyService,
    private readonly authService: AuthService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const authHeader = request.headers.authorization;
    const apiKey = request.headers['x-api-key'] || request.headers['X-API-Key'];

    if (authHeader && authHeader.startsWith('Basic ')) {
      return this.validateBasicAuth(request, authHeader);
    }

    if (apiKey) {
      return this.validateApiKey(request, apiKey);
    }

    throw new UnauthorizedException('Authentication required: provide either Basic Auth or API Key');
  }

  private async validateBasicAuth(request: any, authHeader: string): Promise<boolean> {
    try {
      const token = authHeader.split(' ')[1];
      const user = await this.authService.validateBasicAuthToken(token);
      
      if (!user) {
        throw new UnauthorizedException('Invalid Basic Auth credentials');
      }

      request.user = user;
      request.authMethod = 'basic';
      return true;
    } catch (error) {
      throw new UnauthorizedException('Invalid Basic Auth credentials');
    }
  }

  private async validateApiKey(request: any, apiKey: string): Promise<boolean> {
    const clientIp = request.ip ?? request.connection.remoteAddress ?? request.socket.remoteAddress;
    const clientDomain = request.headers.host ?? request.get('host') ?? request.hostname;
    const validationResult = await this.apiKeyService.validateApiKey(apiKey, clientIp, clientDomain);

    if (!validationResult.isValid) {
      if (validationResult.isIpBlocked) {
        throw new UnauthorizedException('IP address or domain not allowed for this API key');
      }
      throw new UnauthorizedException(validationResult.error || 'Invalid API Key');
    }
    
    request.apiKey = validationResult.apiKey;
    request.authMethod = 'apikey';
    return true;
  }
}

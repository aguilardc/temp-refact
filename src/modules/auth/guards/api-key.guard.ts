import { Injectable, CanActivate, ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { ApiKeyService } from '../../../services/api-key.service';
import { getClientIp } from '../../../common/utils/ip.util';

@Injectable()
export class ApiKeyGuard implements CanActivate {
  constructor(private readonly apiKeyService: ApiKeyService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const apiKey = request.headers['x-api-key'] || request.headers['X-API-Key'];
    
    if (!apiKey) {
      throw new UnauthorizedException('API Key is required in X-API-Key header');
    }
    
    const clientIp = getClientIp(request);
    const validationResult = await this.apiKeyService.validateApiKey(apiKey, clientIp);
    
    if (!validationResult.isValid) {
      if (validationResult.isIpBlocked) {
        throw new UnauthorizedException('IP address not allowed for this API key');
      }
      throw new UnauthorizedException(validationResult.error || 'Invalid API Key');
    }
    
    request.apiKey = validationResult.apiKey;
    return true;
  }
}

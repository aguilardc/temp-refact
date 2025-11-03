import { 
  Controller, 
  Get, 
  Post, 
  Body, 
  Query,
  UseGuards,
  HttpStatus,
  HttpCode
} from '@nestjs/common';
import { ApiKeyService } from '../services/api-key.service';
import { CreateApiKeyData } from '../interfaces/api-key.interface';
import { JwtAuthGuard } from './auth/guards/jwt-auth.guard';

@Controller('api-keys')
@UseGuards(JwtAuthGuard)
export class ApiKeyController {
  constructor(private readonly apiKeyService: ApiKeyService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  async createApiKey(@Body() createData: CreateApiKeyData) {
    const apiKey = await this.apiKeyService.createApiKey(createData);
    return {
      success: true,
      message: 'API key created successfully',
      data: {
        id: apiKey._id,
        clientName: apiKey.clientName,
        email: apiKey.email,
        phone: apiKey.phone,
        allowedIps: apiKey.allowedIps,
        allowAllIps: apiKey.allowAllIps,
        isActive: apiKey.isActive,
        createdAt: apiKey.createdAt
      }
    };
  }

  @Get()
  async getApiKeys(@Query('active') active?: string, @Query('allowAllIps') allowAllIps?: string) {
    let apiKeys;
    
    if (active === 'true') {
      apiKeys = await this.apiKeyService.getActiveApiKeys();
    } else if (allowAllIps === 'true') {
      apiKeys = await this.apiKeyService.getApiKeysWithAllowAllIps();
    } else {
      apiKeys = await this.apiKeyService.getAllApiKeys();
    }

    return {
      success: true,
      data: apiKeys.map(key => ({
        id: key._id,
        clientName: key.clientName,
        email: key.email,
        phone: key.phone,
        allowedIps: key.allowedIps,
        allowAllIps: key.allowAllIps,
        isActive: key.isActive,
        createdAt: key.createdAt,
        updatedAt: key.updatedAt
      }))
    };
  }
} 
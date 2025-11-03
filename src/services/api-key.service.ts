import { Injectable, Logger, NotFoundException, ConflictException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { ApiKey, ApiKeyDocument } from '../schemas/api-key.schema';
import { 
  ApiKeyValidationResult,
  CreateApiKeyData, 
  UpdateApiKeyData 
} from '../interfaces/api-key.interface';
import { DateTimeHelper } from '../common/constants/datetime.constants';

@Injectable()
export class ApiKeyService {
  private readonly logger = new Logger(ApiKeyService.name);

  constructor(
    @InjectModel(ApiKey.name) 
    private readonly apiKeyModel: Model<ApiKeyDocument>,
  ) {}

  async validateApiKey(key: string, clientIp?: string, clientDomain?: string): Promise<ApiKeyValidationResult> {
    this.logger.debug(`Buscando API Key: ***${key.slice(-4)} - IP: ${clientIp} - Domain: ${clientDomain}`);
    
    const apiKey = await this.apiKeyModel.findOne({ key }).exec();
    
    if (!apiKey) {
      this.logger.warn(`API Key no encontrada: ***${key.slice(-4)}`);
      return {
        isValid: false,
        error: 'API key not found'
      };
    }

    this.logger.debug(`API Key encontrada: Cliente: ${apiKey.clientName}, Activa: ${apiKey.isActive}, AllowAllIps: ${apiKey.allowAllIps}, AllowedIps: ${JSON.stringify(apiKey.allowedIps)}`);

    if (!apiKey.isActive) {
      this.logger.warn(`API Key inactiva: ${apiKey.clientName}`);
      return {
        isValid: false,
        isInactive: true,
        error: 'API key is inactive'
      };
    }

    if (!apiKey.allowAllIps && apiKey.allowedIps && apiKey.allowedIps.length > 0) {
      const isAllowed = apiKey.allowedIps.some(allowed => {
        // Validación de IP exacta o con wildcard
        if (clientIp && (allowed === clientIp || (allowed.endsWith('*') && clientIp.startsWith(allowed.slice(0, -1))))) {
          this.logger.debug(`✅ IP permitida: ${clientIp} coincide con ${allowed}`);
          return true;
        }
        
        // Validación de dominio exacto
        if (clientDomain && allowed === clientDomain) {
          this.logger.debug(`✅ Dominio permitido: ${clientDomain} coincide exactamente con ${allowed}`);
          return true;
        }
        
        // Validación de dominio con wildcard (*.example.com)
        if (clientDomain && allowed.startsWith('*.') && clientDomain.endsWith(allowed.slice(2))) {
          this.logger.debug(`✅ Dominio permitido: ${clientDomain} coincide con wildcard ${allowed}`);
          return true;
        }
        
        // Validación de dominio con wildcard al final (example.*)
        if (clientDomain && allowed.endsWith('*') && clientDomain.startsWith(allowed.slice(0, -1))) {
          this.logger.debug(`✅ Dominio permitido: ${clientDomain} coincide con wildcard ${allowed}`);
          return true;
        }
        
        return false;
      });
      
      if (!isAllowed) {
        this.logger.warn(`IP/Dominio no permitido: IP=${clientIp}, Domain=${clientDomain} - Permitidos: ${JSON.stringify(apiKey.allowedIps)}`);
        return {
          isValid: false,
          isIpBlocked: true,
          error: 'IP address or domain not allowed'
        };
      }
    } else {
      this.logger.debug(`Acceso permitido: allowAllIps=${apiKey.allowAllIps} o sin restricciones de IP`);
    }

    this.logger.log(`API Key válida: Cliente: ${apiKey.clientName}`);
    return {
      isValid: true,
      apiKey
    };
  }

  async findApiKey(key: string): Promise<ApiKeyDocument | null> {
      return await this.apiKeyModel.findOne({ key, isActive: true }).exec();
  }

  async validateApiKeyByEmail(email: string): Promise<ApiKeyDocument | null> {
    return this.apiKeyModel.findOne({ email, isActive: true }).exec();
  }

  async getApiKeysByIp(ip: string): Promise<ApiKeyDocument[]> {
    return this.apiKeyModel.find({ 
      allowedIps: { $in: [ip] },
      isActive: true 
    }).exec();
  }

  async getApiKeysByIpOrDomain(ipOrDomain: string): Promise<ApiKeyDocument[]> {
    return this.apiKeyModel.find({ 
      allowedIps: { $in: [ipOrDomain] },
      isActive: true 
    }).exec();
  }

  async addAllowedIp(apiKeyId: string, ip: string): Promise<ApiKeyDocument> {
    const apiKey = await this.apiKeyModel.findByIdAndUpdate(
      apiKeyId,
      {
        $addToSet: { allowedIps: ip },
        updatedAt: DateTimeHelper.getDatabaseDate()
      },
      { new: true }
    ).exec();

    if (!apiKey) {
      throw new NotFoundException('API key not found');
    }

    this.logger.log(`IP ${ip} added to allowed IPs for client: ${apiKey.clientName}`);
    return apiKey;
  }

  async addAllowedDomain(apiKeyId: string, domain: string): Promise<ApiKeyDocument> {
    const apiKey = await this.apiKeyModel.findByIdAndUpdate(
      apiKeyId,
      {
        $addToSet: { allowedIps: domain },
        updatedAt: DateTimeHelper.getDatabaseDate()
      },
      { new: true }
    ).exec();

    if (!apiKey) {
      throw new NotFoundException('API key not found');
    }

    this.logger.log(`Domain ${domain} added to allowed IPs/domains for client: ${apiKey.clientName}`);
    return apiKey;
  }

  async addAllowedIpOrDomain(apiKeyId: string, ipOrDomain: string): Promise<ApiKeyDocument> {
    const apiKey = await this.apiKeyModel.findByIdAndUpdate(
      apiKeyId,
      {
        $addToSet: { allowedIps: ipOrDomain },
        updatedAt: DateTimeHelper.getDatabaseDate()
      },
      { new: true }
    ).exec();

    if (!apiKey) {
      throw new NotFoundException('API key not found');
    }

    this.logger.log(`${ipOrDomain} added to allowed IPs/domains for client: ${apiKey.clientName}`);
    return apiKey;
  }

  async removeAllowedIp(apiKeyId: string, ip: string): Promise<ApiKeyDocument> {
    const apiKey = await this.apiKeyModel.findByIdAndUpdate(
      apiKeyId,
      {
        $pull: { allowedIps: ip },
        updatedAt: DateTimeHelper.getDatabaseDate()
      },
      { new: true }
    ).exec();

    if (!apiKey) {
      throw new NotFoundException('API key not found');
    }

    this.logger.log(`IP ${ip} removed from allowed IPs for client: ${apiKey.clientName}`);
    return apiKey;
  }

  async removeAllowedDomain(apiKeyId: string, domain: string): Promise<ApiKeyDocument> {
    const apiKey = await this.apiKeyModel.findByIdAndUpdate(
      apiKeyId,
      {
        $pull: { allowedIps: domain },
        updatedAt: DateTimeHelper.getDatabaseDate()
      },
      { new: true }
    ).exec();

    if (!apiKey) {
      throw new NotFoundException('API key not found');
    }

    this.logger.log(`Domain ${domain} removed from allowed IPs/domains for client: ${apiKey.clientName}`);
    return apiKey;
  }

  async removeAllowedIpOrDomain(apiKeyId: string, ipOrDomain: string): Promise<ApiKeyDocument> {
    const apiKey = await this.apiKeyModel.findByIdAndUpdate(
      apiKeyId,
      {
        $pull: { allowedIps: ipOrDomain },
        updatedAt: DateTimeHelper.getDatabaseDate()
      },
      { new: true }
    ).exec();

    if (!apiKey) {
      throw new NotFoundException('API key not found');
    }

    this.logger.log(`${ipOrDomain} removed from allowed IPs/domains for client: ${apiKey.clientName}`);
    return apiKey;
  }

  async enableAllowAllIps(apiKeyId: string): Promise<ApiKeyDocument> {
    const apiKey = await this.apiKeyModel.findByIdAndUpdate(
      apiKeyId,
      {
        allowAllIps: true,
        updatedAt: DateTimeHelper.getDatabaseDate()
      },
      { new: true }
    ).exec();

    if (!apiKey) {
      throw new NotFoundException('API key not found');
    }

    this.logger.log(`Allow all IPs enabled for client: ${apiKey.clientName}`);
    return apiKey;
  }

  async disableAllowAllIps(apiKeyId: string): Promise<ApiKeyDocument> {
    const apiKey = await this.apiKeyModel.findByIdAndUpdate(
      apiKeyId,
      {
        allowAllIps: false,
        updatedAt: DateTimeHelper.getDatabaseDate()
      },
      { new: true }
    ).exec();

    if (!apiKey) {
      throw new NotFoundException('API key not found');
    }

    this.logger.log(`Allow all IPs disabled for client: ${apiKey.clientName}`);
    return apiKey;
  }

  async getApiKeysWithAllowAllIps(): Promise<ApiKeyDocument[]> {
    return this.apiKeyModel.find({ 
      allowAllIps: true,
      isActive: true 
    }).exec();
  }

  async createApiKey(data: CreateApiKeyData): Promise<ApiKeyDocument> {
    const existingApiKey = await this.apiKeyModel.findOne({ key: data.key }).exec();
    if (existingApiKey) {
      throw new ConflictException('API key already exists');
    }

    const apiKey = new this.apiKeyModel({
      ...data,
      createdAt: DateTimeHelper.getDatabaseDate(),
      updatedAt: DateTimeHelper.getDatabaseDate(),
    });

    const result = await apiKey.save();
    this.logger.log(`API key created for client: ${data.clientName}`);
    
    return result;
  }

  async getApiKeyByKey(key: string): Promise<ApiKeyDocument | null> {
    return this.apiKeyModel.findOne({ key }).exec();
  }

  async getApiKeyById(id: string): Promise<ApiKeyDocument | null> {
    return this.apiKeyModel.findById(id).exec();
  }

  async getAllApiKeys(): Promise<ApiKeyDocument[]> {
    return this.apiKeyModel.find().sort({ createdAt: -1 }).exec();
  }

  async getActiveApiKeys(): Promise<ApiKeyDocument[]> {
    return this.apiKeyModel.find({ isActive: true }).exec();
  }

  async updateApiKey(id: string, data: UpdateApiKeyData): Promise<ApiKeyDocument> {
    const apiKey = await this.apiKeyModel.findByIdAndUpdate(
      id,
      {
        ...data,
        updatedAt: DateTimeHelper.getDatabaseDate()
      },
      { new: true }
    ).exec();

    if (!apiKey) {
      throw new NotFoundException('API key not found');
    }

    this.logger.log(`API key updated for client: ${apiKey.clientName}`);
    return apiKey;
  }

  async deleteApiKey(id: string): Promise<void> {
    const result = await this.apiKeyModel.findByIdAndDelete(id).exec();
    if (!result) {
      throw new NotFoundException('API key not found');
    }

    this.logger.log(`API key deleted for client: ${result.clientName}`);
  }

  async deactivateApiKey(id: string): Promise<ApiKeyDocument> {
    return this.updateApiKey(id, { isActive: false });
  }

  async activateApiKey(id: string): Promise<ApiKeyDocument> {
    return this.updateApiKey(id, { isActive: true });
  }

  async getApiKeyStats(): Promise<{
    total: number;
    active: number;
    inactive: number;
  }> {
    const [total, active] = await Promise.all([
      this.apiKeyModel.countDocuments(),
      this.apiKeyModel.countDocuments({ isActive: true })
    ]);

    return { total, active, inactive: total - active };
  }
} 
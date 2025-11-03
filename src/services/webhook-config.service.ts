import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { WebhookConfig, WebhookConfigDocument } from '../schemas/webhook-config.schema';
import { DateTimeHelper } from '../common/constants/datetime.constants';

export interface CreateWebhookConfigData {
  webhookType: string;
  applicationType: string;
  targetEndpoint: string;
  targetMethod?: string;
  maxRetries?: number;
  baseDelayMs?: number;
  maxDelayMs?: number;
  isActive?: boolean;
  headers?: Record<string, any>;
  metadata?: {
    description?: string;
    priority?: number;
    timeoutMs?: number;
  };
}

export interface UpdateWebhookConfigData {
  targetEndpoint?: string;
  targetMethod?: string;
  maxRetries?: number;
  baseDelayMs?: number;
  maxDelayMs?: number;
  isActive?: boolean;
  headers?: Record<string, any>;
  metadata?: {
    description?: string;
    priority?: number;
    timeoutMs?: number;
  };
}

@Injectable()
export class WebhookConfigService {
  private readonly logger = new Logger(WebhookConfigService.name);

  constructor(
    @InjectModel(WebhookConfig.name) 
    private readonly webhookConfigModel: Model<WebhookConfigDocument>,
  ) {}

  async createWebhookConfig(data: CreateWebhookConfigData): Promise<WebhookConfigDocument> {
    const existingConfig = await this.webhookConfigModel.findOne({ webhookType: data.webhookType });
    if (existingConfig) {
      throw new Error(`Webhook config for type '${data.webhookType}' already exists`);
    }

    const webhookConfig = new this.webhookConfigModel({
      ...data,
      targetMethod: data.targetMethod ?? 'POST',
      maxRetries: data.maxRetries ?? 3,
      baseDelayMs: data.baseDelayMs ?? 5000,
      maxDelayMs: data.maxDelayMs ?? 300000,
      isActive: data.isActive !== false,
      createdAt: DateTimeHelper.getDatabaseDate(),
      updatedAt: DateTimeHelper.getDatabaseDate(),
    });

    const result = await webhookConfig.save();
    this.logger.log(`Webhook config created: ${result._id} for type ${data.webhookType}`);
    
    return result;
  }

  async getWebhookConfig(webhookType: string): Promise<WebhookConfigDocument | null> {
    return this.webhookConfigModel.findOne({ webhookType, isActive: true }).exec();
  }

  async getWebhookConfigByTypeAndApplication(application: string): Promise<WebhookConfigDocument | null> {
    return this.webhookConfigModel.findOne({
      application,
      isActive: true
    }).exec();
  }

  async getAllWebhookConfigs(): Promise<WebhookConfigDocument[]> {
    return this.webhookConfigModel.find().sort({ createdAt: -1 }).exec();
  }

  async getActiveWebhookConfigs(): Promise<WebhookConfigDocument[]> {
    return this.webhookConfigModel.find({ isActive: true }).exec();
  }

  async updateWebhookConfig(webhookType: string, data: UpdateWebhookConfigData): Promise<WebhookConfigDocument> {
    const webhookConfig = await this.webhookConfigModel.findOneAndUpdate(
      { webhookType },
      {
        ...data,
        updatedAt: DateTimeHelper.getDatabaseDate()
      },
      { new: true }
    ).exec();

    if (!webhookConfig) {
      throw new Error(`Webhook config for type '${webhookType}' not found`);
    }

    this.logger.log(`Webhook config updated: ${webhookType}`);
    return webhookConfig;
  }

  async deleteWebhookConfig(webhookType: string): Promise<void> {
    const result = await this.webhookConfigModel.findOneAndDelete({ webhookType }).exec();
    if (!result) {
      throw new Error(`Webhook config for type '${webhookType}' not found`);
    }

    this.logger.log(`Webhook config deleted: ${webhookType}`);
  }

  async activateWebhookConfig(webhookType: string): Promise<WebhookConfigDocument> {
    return this.updateWebhookConfig(webhookType, { isActive: true });
  }

  async deactivateWebhookConfig(webhookType: string): Promise<WebhookConfigDocument> {
    return this.updateWebhookConfig(webhookType, { isActive: false });
  }

  async getDefaultConfig(): Promise<{
    targetEndpoint: string;
    targetMethod: string;
    maxRetries: number;
    baseDelayMs: number;
    maxDelayMs: number;
  }> {
    return {
      targetEndpoint: process.env.WEBHOOK_TARGET_ENDPOINT ?? 'http://localhost:3001/webhook/process',
      targetMethod: 'POST',
      maxRetries: 3,
      baseDelayMs: 5000,
      maxDelayMs: 300000,
    };
  }

  async getWebhookConfigByApiKey(apiKey: string): Promise<WebhookConfigDocument | null> {
    return this.webhookConfigModel.findOne({ apiKey, isActive: true }).exec();
  }
}
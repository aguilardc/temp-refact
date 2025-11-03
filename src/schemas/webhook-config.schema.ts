import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';
import { DateTimeHelper } from '../common/constants/datetime.constants';

export type WebhookConfigDocument = WebhookConfig & Document;

@Schema({
  collection: 'webhookConfigs',
  timestamps: false,
  versionKey: false,
})
export class WebhookConfig {
  @Prop({ required: true, unique: true, index: true })
  webhookType: string;

  @Prop({ required: true })
  application: string;

  @Prop({ required: true })
  targetEndpoint: string;

  @Prop({ required: true, enum: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'], default: 'POST' })
  targetMethod: string;

  @Prop({ required: true, default: 3 })
  maxRetries: number;

  @Prop({ required: true, default: 5000 })
  baseDelayMs: number;

  @Prop({ required: true, default: 300000 })
  maxDelayMs: number;

  @Prop({ required: true, default: true })
  isActive: boolean;

  @Prop({ type: Object })
  headers: Record<string, any>;

  @Prop({ type: Object })
  metadata: {
    description?: string;
    priority?: number;
    timeoutMs?: number;
  };

  @Prop({ default: () => DateTimeHelper.getDatabaseDate(), index: true })
  createdAt: Date;

  @Prop({ default: () => DateTimeHelper.getDatabaseDate() })
  updatedAt: Date;
}

export const WebhookConfigSchema = SchemaFactory.createForClass(WebhookConfig);

WebhookConfigSchema.index({ webhookType: 1 }, { unique: true });
WebhookConfigSchema.index({ isActive: 1 });
WebhookConfigSchema.index({ createdAt: -1 }); 
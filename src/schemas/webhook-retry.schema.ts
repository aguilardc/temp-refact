import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Schema as MongooseSchema } from 'mongoose';
import { DateTimeHelper } from '../common/constants/datetime.constants';

export type WebhookRetryDocument = WebhookRetry & Document;

@Schema({
  collection: 'webhookRetries',
  timestamps: false,
  versionKey: false,
})
export class WebhookRetry {
  @Prop({ required: true, index: true })
  auditLogId: string;

  @Prop({ required: true, index: true })
  webhookType: string;

  @Prop({ required: false, default: '' }) // Cambiado a opcional con valor por defecto
  targetEndpoint: string;

  @Prop({ required: true, enum: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'], default: 'POST' })
  targetMethod: string;

  @Prop({ type: MongooseSchema.Types.Mixed, required: true })
  payload: any;

  @Prop({ type: Object })
  headers: Record<string, any>;

  @Prop({ required: true, default: 0 })
  retryCount: number;

  @Prop({ required: true, default: 3, index: true })
  maxRetries: number;

  @Prop({ 
    required: true, 
    enum: ['pending', 'processing', 'completed', 'failed', 'cancelled'],
    default: 'pending',
    index: true 
  })
  status: string;

  @Prop({ type: Date, index: true })
  nextRetryAt: Date;

  @Prop({ type: Date })
  lastRetryAt: Date;

  @Prop({ type: Date })
  completedAt: Date;

  @Prop({ type: Object })
  lastError: {
    message: string;
    statusCode?: number;
    response?: any;
  };

  @Prop({ type: Object })
  responseBody: any;

  @Prop({ type: Object })
  responseHeaders: Record<string, any>;

  @Prop({ type: Object })
  requestBody: any;

  @Prop({ type: Object })
  requestHeaders: Record<string, any>;

  @Prop({ type: Number, default: 0, index: true })
  statusCode: number;

  @Prop({ type: [Object] })
  retryHistory: Array<{
    attempt: number;
    timestamp: Date;
    status: 'success' | 'error';
    error?: string;
    response?: any;
    responseBody?: any;
    responseHeaders?: Record<string, any>;
    requestBody?: any;
    requestHeaders?: Record<string, any>;
  }>;

  @Prop({ type: Object })
  metadata: {
    sourceIp: string;
    userAgent: string;
    originalRequestId: string;
    priority: number;
  };

  @Prop({ default: () => DateTimeHelper.getDatabaseDate(), index: true })
  createdAt: Date;

  @Prop({ default: () => DateTimeHelper.getDatabaseDate() })
  updatedAt: Date;
}

export const WebhookRetrySchema = SchemaFactory.createForClass(WebhookRetry);

WebhookRetrySchema.index({ auditLogId: 1 });
WebhookRetrySchema.index({ status: 1, nextRetryAt: 1 });
WebhookRetrySchema.index({ retryCount: 1, maxRetries: 1 });
WebhookRetrySchema.index({ createdAt: -1 });
WebhookRetrySchema.index({ webhookType: 1, status: 1 });
WebhookRetrySchema.index({ 'metadata.priority': 1, nextRetryAt: 1 });
WebhookRetrySchema.index({ maxRetries: 1 }); 
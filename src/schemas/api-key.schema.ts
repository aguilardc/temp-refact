import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';
import { DateTimeHelper } from '../common/constants/datetime.constants';

export type ApiKeyDocument = ApiKey & Document;

@Schema({
  collection: 'apiKeys',
  timestamps: false,
  versionKey: false,
})
export class ApiKey {
  @Prop({ required: true, unique: true, index: true })
  key: string;

  @Prop({ required: true, index: true })
  clientName: string;

  @Prop({ required: false, index: true })
  email?: string;

  @Prop({ required: false })
  phone?: string;

  // Array que soporta tanto IPs como dominios
  // Ejemplos: ["192.168.1.100", "*.example.com", "api.domain.com", "10.0.0.*"]
  @Prop({ type: [String], default: [] })
  allowedIps: string[];

  @Prop({ required: false, default: false, index: true })
  allowAllIps: boolean;

  @Prop({ required: true, default: true, index: true })
  isActive: boolean;

  @Prop({ type: String, index: true })
  application: string;

  @Prop({ default: () => DateTimeHelper.getDatabaseDate(), index: true })
  createdAt: Date;

  @Prop({ default: () => DateTimeHelper.getDatabaseDate() })
  updatedAt: Date;
}

export const ApiKeySchema = SchemaFactory.createForClass(ApiKey);

ApiKeySchema.index({ key: 1 }, { unique: true });
ApiKeySchema.index({ isActive: 1 });
ApiKeySchema.index({ createdAt: -1 });
ApiKeySchema.index({ email: 1 });
ApiKeySchema.index({ allowedIps: 1 });
ApiKeySchema.index({ allowAllIps: 1 }); 
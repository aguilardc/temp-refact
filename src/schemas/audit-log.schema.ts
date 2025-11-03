import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';
import { DateTimeHelper } from '../common/constants/datetime.constants';

export type AuditLogDocument = AuditLog & Document;

@Schema({
  collection: 'auditLogs',
  timestamps: false,
  versionKey: false,
})
export class AuditLog {
  @Prop({ required: true, index: true })
  userId: string;

  @Prop({ type: String, index: true })
  cid?: string;

  @Prop({ required: true, index: true })
  route: string;

  @Prop({ required: true })
  method: string;

  @Prop({ required: true })
  ip: string;

  @Prop({ 
    required: true, 
    enum: ['invoice-files', 'invoice-additional', 'add-invoice-conformity', 'transfer-accountant', 'get-sunat-invoice', 'webhook', 'auth', 'other', 'start-acv', 'get-process', 'redeem'],
    default: 'other',
    index: true 
  })
  requestType: string;

  @Prop({ 
    type: String,
    index: true,
    description: 'Flag específico del proceso para seguimiento granular (ej: REGISTER_INVOICE, INVOICE_ADDITIONAL_INFO, etc.)'
  })
  processFlag?: string;

  @Prop({ type: String })
  clientHeaders: string; // JSON stringified

  @Prop({ type: String })
  clientBody: string; // JSON stringified

  @Prop()
  forwardedTo?: string;

  @Prop({ type: String })
  externalRequestHeaders?: string; // JSON stringified

  @Prop({ type: String })
  externalRequestBody?: string; // JSON stringified

  @Prop({ type: String })
  externalResponse?: string; // JSON stringified

  @Prop({ type: String })
  finalResponse: string; // JSON stringified

  @Prop({ 
    required: true, 
    enum: ['info', 'warn', 'error', 'debug'],
    default: 'info',
    index: true 
  })
  level: string;

  @Prop({ 
    required: true, 
    enum: ['REGISTRADO', 'VERIFICADO', 'ERROR'],
    default: 'REGISTRADO',
    index: true 
  })
  state: string;

  @Prop({ required: true })
  message: string;

  @Prop({ type: String })
  metadata?: string; // JSON stringified

  @Prop({ type: Object })
  error?: {
    name: string;
    message: string;
    stack?: string;
    code?: string;
  };

  @Prop({ type: Number })
  totalDuration?: number; // Duración total del request en milliseconds

  @Prop({ type: String })
  timestamp?: string; // Timestamp formateado en zona horaria de Lima para fácil lectura

  @Prop({ 
    type: [{
      originalName: { type: String, required: true },
      s3Key: { type: String, required: false },
      s3Url: { type: String, required: false },
      size: { type: Number, required: true },
      uploadedAt: { type: Date, required: true },
      validationStatus: { type: String, enum: ['valid', 'invalid'], required: true },
      validationErrors: [{ type: String }],
    }],
    default: []
  })
  files?: Array<{
    originalName: string;
    s3Key?: string;
    s3Url?: string;
    size: number;
    uploadedAt: Date;
    validationStatus: 'valid' | 'invalid';
    validationErrors?: string[];
  }>;

  @Prop({ type: Number, index: true })
  cavaliIdProceso?: number;

  @Prop({ type: Number, index: true })
  idProceso?: number;

  @Prop({ type: Number })
  cavaliResultCode?: number;

  @Prop({ type: String })
  cavaliMessage?: string;

  @Prop({ type: Number })
  cavaliStatusCode?: number;

  @Prop({ type: String })
  cavaliResponseBody?: string; // JSON stringified

  @Prop({ type: String })
  cavaliResponseHeaders?: string; // JSON stringified

  @Prop({ default: () => DateTimeHelper.getDatabaseDate(), index: true })
  createdAt: Date;

  @Prop({ default: () => DateTimeHelper.getDatabaseDate() })
  updatedAt: Date;
}

export const AuditLogSchema = SchemaFactory.createForClass(AuditLog);

// Índices compuestos para mejorar performance
AuditLogSchema.index({ userId: 1, createdAt: -1 });
AuditLogSchema.index({ cid: 1, createdAt: -1 });
AuditLogSchema.index({ route: 1, method: 1, createdAt: -1 });
AuditLogSchema.index({ level: 1, createdAt: -1 });
AuditLogSchema.index({ createdAt: -1 }); // Para queries por fecha
AuditLogSchema.index({ cavaliIdProceso: 1, createdAt: -1 }); // Para seguimiento de procesos Cavali
AuditLogSchema.index({ idProceso: 1, createdAt: -1 }); // Para seguimiento de procesos por ID principal
AuditLogSchema.index({ requestType: 1, cavaliResultCode: 1, createdAt: -1 }); // Para análisis de éxito/error por tipo
AuditLogSchema.index({ processFlag: 1, createdAt: -1 }); // Para seguimiento específico de procesos por flag
AuditLogSchema.index({ processFlag: 1, cavaliIdProceso: 1, createdAt: -1 }); // Para seguimiento completo de procesos Cavali por flag
AuditLogSchema.index({ processFlag: 1, idProceso: 1, createdAt: -1 }); // Para seguimiento completo de procesos por ID principal
AuditLogSchema.index({ cavaliStatusCode: 1, createdAt: -1 }); // Para análisis de éxito/error por status code HTTP

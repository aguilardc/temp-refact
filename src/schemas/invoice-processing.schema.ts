import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Schema as MongooseSchema } from 'mongoose';
import { DateTimeHelper } from '../common/constants/datetime.constants';

export type InvoiceProcessingDocument = InvoiceProcessing & Document;

@Schema({
  collection: 'invoiceProcessing',
  timestamps: false,
  versionKey: false,
})
export class InvoiceProcessing {
  @Prop({ required: true, index: true })
  userId: string;

  @Prop({ required: true, unique: true, index: true })
  processNumber: number;

  @Prop({ type: Number, index: true })
  idProceso?: number;

  @Prop({ required: true, index: true })
  auditLogId: string; // Referencia al audit log principal

  @Prop({ type: String, index: true })
  cid?: string;

  @Prop({ type: Number, default: 0, index: true })
  retryCount: number;

  @Prop({ required: true })
  totalFiles: number;

  @Prop({ required: true })
  successfulFiles: number;

  @Prop({ required: true })
  failedFiles: number;

  @Prop({ 
    required: true, 
    enum: ['REGISTRADO', 'VERIFICADO', 'ERROR'],
    default: 'REGISTRADO',
    index: true 
  })
  state: string;

  @Prop({ 
    type: Boolean, 
    default: false,
    index: true 
  })
  completed: boolean;

  @Prop({ type: [MongooseSchema.Types.Mixed] })
  dataXML?: any[]; // Array de objetos con datos extraídos del XML
  
  @Prop({ type: [MongooseSchema.Types.Mixed] })
  dataBody?: any[]; // Array de objetos con data del cliente

  // Array de IDs únicos de facturas para validación de duplicados (solo para procesos exitosos)
  @Prop({ 
    type: [{ type: String, index: true }],
    default: []
  })
  uniqueInvoiceIds: string[];

  @Prop({ 
    type: [{
      fileName: { type: String, required: true },
      fileHash: { type: String, required: true, index: true }, // MD5 hash del archivo
      fileSize: { type: Number, required: true },
      
      // Datos de identificación de la factura
      invoiceNumber: { type: String, required: true, index: true }, // Número completo de factura
      invoiceSeries: { type: String, required: true, index: true }, // Serie de la factura
      invoiceNumeration: { type: String, required: true, index: true }, // Numeración de la factura
      supplierRuc: { type: String, required: true, index: true }, // RUC del proveedor
      clientRuc: { type: String, required: true, index: true }, // RUC del cliente
      invoiceAmount: { type: String, required: true }, // Monto de la factura
      invoiceDate: { type: Date, required: true, index: true }, // Fecha de emisión
      
      // Identificador de la factura basado en datos críticos
      invoiceUniqueId: { type: String, required: true, index: true }, // supplierRuc-invoiceNumber-invoiceDate
      
      // Estado del procesamiento
      validationStatus: { type: String, enum: ['valid', 'invalid'], required: true },
      validationErrors: [{ type: String }],
      
      // Información de S3
      s3Key: { type: String },
      s3Url: { type: String },
      
      // Estado de la integración
      processed: { type: Boolean, default: false },
      processedAt: { type: Date },
      
      // Datos adicionales del cliente
      cid: { type: String, required: true, index: true }, // UUID del cliente
      ruc: { type: String, index: true }, // RUC del proveedor (opcional)
      serie: { type: String, index: true }, // Serie de la factura (opcional)
      number: { type: String, index: true }, // Número de la factura (opcional)
      ubigeo: { type: String, index: true }, // Código UBIGEO (opcional)
      clientUbigeo: { type: String, index: false }, // Código UBIGEO Deudor (opcional)
              invoiceData: { type: MongooseSchema.Types.Mixed }, // Objeto data completo del cliente
        requestBody: { type: String }, // Cuerpo completo de la petición original (JSON stringified)
        dataBody: { type: String }, // Data del cliente (JSON stringified)
        dataXML: { type: String }, // Data extraída del XML (JSON stringified)
    }],
    required: true
  })
  invoices: Array<{
    fileName: string;
    fileHash: string;
    fileSize: number;
    invoiceNumber: string;
    invoiceSeries: string;
    invoiceNumeration: string;
    supplierRuc: string;
    clientRuc: string;
    invoiceAmount: string;
    invoiceDate: Date;
    invoiceUniqueId: string;
    validationStatus: 'valid' | 'invalid';
    validationErrors?: string[];
    s3Key?: string;
    s3Url?: string;
    processed: boolean;
    processedAt?: Date;
    cid: string;
    ruc?: string;
    serie?: string;
    number?: string;
    ubigeo?: string;
    clientUbigeo?: string;
    invoiceData?: any; // Added for the new field
    requestBody?: string; // Added for the new field
    dataBody?: string; // Data del cliente (JSON stringified)
    dataXML?: string; // Data extraída del XML (JSON stringified)
  }>;

  // Estado de la integración con Cavali
  @Prop({ 
    type: {
      attempted: { type: Boolean, default: false },
      success: { type: Boolean, default: false },
      attemptedAt: { type: Date },
      completedAt: { type: Date },
      cavaliProcessId: { type: Number }, // ID del proceso en Cavali
      cavaliResultCode: { type: Number }, // Código de resultado de Cavali
      cavaliMessage: { type: String }, // Mensaje de Cavali
      errorMessage: { type: String }, // Mensaje de error si falló
      retryCount: { type: Number, default: 0 }, // Número de reintentos
      lastRetryAt: { type: Date }, // Última vez que se reintentó
    },
    default: () => ({
      attempted: false,
      success: false,
      retryCount: 0
    })
  })
  cavaliIntegration: {
    attempted: boolean;
    success: boolean;
    attemptedAt?: Date;
    completedAt?: Date;
    cavaliProcessId?: number;
    cavaliResultCode?: number;
    cavaliMessage?: string;
    errorMessage?: string;
    retryCount: number;
    lastRetryAt?: Date;
  };

  // Metadatos adicionales
  @Prop({ type: String })
  integrationVersion?: string; // Versión de la integración para futuras migraciones

  @Prop({ type: String })
  requestOrigin?: string; // Origen de la petición (web, api, etc.)

  @Prop({ default: () => DateTimeHelper.getDatabaseDate(), index: true })
  createdAt: Date;

  @Prop({ default: () => DateTimeHelper.getDatabaseDate() })
  updatedAt: Date;
}

export const InvoiceProcessingSchema = SchemaFactory.createForClass(InvoiceProcessing);

// Índices compuestos para optimizar consultas
InvoiceProcessingSchema.index({ userId: 1, createdAt: -1 });
InvoiceProcessingSchema.index({ processNumber: 1 }, { unique: true });
InvoiceProcessingSchema.index({ idProceso: 1, createdAt: -1 });
InvoiceProcessingSchema.index({ 'invoices.invoiceUniqueId': 1 }, { unique: true });
InvoiceProcessingSchema.index({ 'invoices.fileHash': 1 });
InvoiceProcessingSchema.index({ 'invoices.supplierRuc': 1, 'invoices.invoiceDate': -1 });
InvoiceProcessingSchema.index({ 'cavaliIntegration.success': 1, createdAt: -1 });
InvoiceProcessingSchema.index({ 'cavaliIntegration.attempted': 1, 'cavaliIntegration.success': 1 });
InvoiceProcessingSchema.index({ createdAt: -1 }); // Para queries por fecha
InvoiceProcessingSchema.index({ completed: 1, createdAt: -1 }); // Para queries del cron job

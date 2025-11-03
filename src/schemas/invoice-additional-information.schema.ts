import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Schema as MongooseSchema } from 'mongoose';
import { DateTimeHelper } from '../common/constants/datetime.constants';

export type InvoiceAdditionalInformationDocument = InvoiceAdditionalInformation & Document;

@Schema({
  collection: 'invoiceAdditionalInformation',
  timestamps: false,
  versionKey: false,
})
export class InvoiceAdditionalInformation {
  @Prop({ required: true, index: true })
  userId: string;

  @Prop({ required: true, unique: true, index: true })
  processNumber: number;

  @Prop({ required: true, index: true })
  auditLogId: string;

  @Prop({ required: true })
  totalInvoices: number;

  @Prop({ required: true })
  successfulInvoices: number;

  @Prop({ required: true })
  failedInvoices: number;

  @Prop({ 
    type: [{
      // Identificación única de la factura
      invoiceUniqueId: { type: String, required: true, index: true },
      // invoiceCode (objeto): providerRuc, series, numeration, authorizationNumber, invoiceType
      providerRuc: { type: Number, required: true, index: true, min: 10000000000, max: 99999999999 },
      series: { type: String, required: true, index: true, minlength: 4, maxlength: 4 },
      numeration: { type: Number, required: true, index: true, min: 1, max: 99999999 },
      authorizationNumber: { type: String, required: false },
      invoiceType: { type: String, required: true, enum: ['01', '02'], index: true },
      // Opcionales
      expirationDate: { type: String, required: false },
      department: { type: String, required: false },
      province: { type: String, required: false },
      district: { type: String, required: false },
      addressSupplier: { type: String, required: false },
      typePayment: { type: Number, required: false, enum: [0, 1] },
      numberQuota: { type: Number, required: false, min: 0, max: 24 },
      deliverDateAcq: { type: String, required: false },
      paymentDate: { type: String, required: false },
      netAmount: { type: Number, required: false },
      additionalFieldOne: { type: String, required: false, minlength: 1, maxlength: 100 },
      // Otros campos que pueden existir en el flujo actual
      acqDepartment: { type: String, required: false },
      acqProvince: { type: String, required: false },
      acqDistrict: { type: String, required: false },
      addressAcquirer: { type: String, required: false },
      otherOne: { type: String, required: false },
      otherTwo: { type: String, required: false },
      additionalFieldTwo: { type: MongooseSchema.Types.Mixed, required: false },
      paymentDetail: {
        payment: [{
          number: { type: Number, required: false },
          netAmount: { type: Number, required: false },
          paymentDate: { type: String, required: false }
        }]
      },
      validationStatus: { type: String, enum: ['valid', 'invalid'], required: true },
      validationErrors: [{ type: String }],
      processed: { type: Boolean, default: false },
      processedAt: { type: Date },
      originalInvoiceId: { type: String, index: true },
      originalProcessNumber: { type: Number, index: true },
    }],
    required: true
  })
  invoices: Array<{
    invoiceUniqueId: string;
    providerRuc: number;
    series: string;
    numeration: number;
    authorizationNumber?: string;
    invoiceType: string;
    expirationDate?: string;
    department?: string;
    province?: string;
    district?: string;
    addressSupplier?: string;
    typePayment?: number;
    numberQuota?: number;
    deliverDateAcq?: string;
    paymentDate?: string;
    netAmount?: number;
    additionalFieldOne?: string;
    acqDepartment?: string;
    acqProvince?: string;
    acqDistrict?: string;
    addressAcquirer?: string;
    otherOne?: string;
    otherTwo?: string;
    additionalFieldTwo?: any;
    paymentDetail?: {
      payment: Array<{
        number?: number;
        netAmount?: number;
        paymentDate?: string;
      }>;
    };
    validationStatus: 'valid' | 'invalid';
    validationErrors?: string[];
    processed: boolean;
    processedAt?: Date;
    originalInvoiceId?: string;
    originalProcessNumber?: number;
  }>;

  @Prop({ 
    type: {
      attempted: { type: Boolean, default: false },
      success: { type: Boolean, default: false },
      attemptedAt: { type: Date },
      completedAt: { type: Date },
      cavaliProcessId: { type: Number },
      cavaliResultCode: { type: Number },
      cavaliMessage: { type: String },
      errorMessage: { type: String },
      retryCount: { type: Number, default: 0 },
      lastRetryAt: { type: Date },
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

  @Prop({ type: String })
  integrationVersion?: string;

  @Prop({ type: String })
  requestOrigin?: string;

  @Prop({ default: () => DateTimeHelper.getDatabaseDate(), index: true })
  createdAt: Date;

  @Prop({ default: () => DateTimeHelper.getDatabaseDate() })
  updatedAt: Date;
}

export const InvoiceAdditionalInformationSchema = SchemaFactory.createForClass(InvoiceAdditionalInformation);

InvoiceAdditionalInformationSchema.index({ userId: 1, createdAt: -1 });
InvoiceAdditionalInformationSchema.index({ processNumber: 1 }, { unique: true });
InvoiceAdditionalInformationSchema.index({ 'invoices.invoiceUniqueId': 1 }, { unique: true });
InvoiceAdditionalInformationSchema.index({ 'invoices.providerRuc': 1, 'invoices.series': 1, 'invoices.numeration': 1 });
InvoiceAdditionalInformationSchema.index({ 'invoices.typePayment': 1, createdAt: -1 });
InvoiceAdditionalInformationSchema.index({ 'invoices.originalInvoiceId': 1 });
InvoiceAdditionalInformationSchema.index({ 'invoices.originalProcessNumber': 1 });
InvoiceAdditionalInformationSchema.index({ 'cavaliIntegration.success': 1, createdAt: -1 });
InvoiceAdditionalInformationSchema.index({ 'cavaliIntegration.attempted': 1, 'cavaliIntegration.success': 1 });
InvoiceAdditionalInformationSchema.index({ createdAt: -1 }); 
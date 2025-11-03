export interface InvoiceData {
  fileName: string;
  fileBuffer: Buffer;
  fileSize: number;
  fileHash: string;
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
  cid: string;
  ruc?: string;
  serie?: string;
  number?: string;
  ubigeo?: string;
  invoiceData?: any; // Objeto data completo del cliente
  requestBody?: string; // Cuerpo completo de la petición original (JSON stringified)
  dataBody?: any; // Data del cliente (objeto)
  dataXML?: any; // Data extraída del XML (objeto)
}

export interface CreateInvoiceProcessingData {
  userId: string;
  processNumber: number;
  auditLogId: string;
  cid?: string;
  totalFiles: number;
  successfulFiles: number;
  failedFiles: number;
  invoices: InvoiceData[];
  dataXML?: any[]; // Array de objetos con datos extraídos del XML
  dataBody?: any[]; // Array de objetos con data del cliente
  state?: string; // Estado del proceso
  integrationVersion?: string;
  requestOrigin?: string;
  retryCount?: number;
}

export interface UpdateCavaliIntegrationData {
  processNumber: number;
  success: boolean;
  cavaliProcessId?: number;
  cavaliResultCode?: number;
  cavaliMessage?: string;
  errorMessage?: string;
} 
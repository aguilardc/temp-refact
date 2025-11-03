export interface InvoiceData {
  cid: string;
  ruc?: string;
  serie?: string;
  number?: string;
  ubigeo?: string;
}

export interface InvoiceWithBase64 {
  base64: string;
  data: InvoiceData;
}

export interface ProcessInvoicesRequest {
  invoices: InvoiceWithBase64[];
}

export interface ProcessedInvoiceData {
  fileName: string;
  fileBuffer: Buffer;
  fileHash: string;
  fileSize: number;
  base64: string; // Base64 original del archivo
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
  clientUbigeo?: string;
  dataBody?: any; // Data del cliente (objeto)
  dataXML?: any; // Data extraída del XML (objeto)
  invoiceData?: any; // Objeto data completo del cliente
} 
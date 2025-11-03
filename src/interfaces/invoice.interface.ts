export interface InvoiceMapper {
  field: string;           // Nombre del campo en la respuesta
  xmlPath: string;         // Ruta en el XML (ej: "Invoice.InvoiceHeader.ID")
  required: boolean;       // Si es obligatorio
  type: 'string' | 'number' | 'date' | 'boolean';
  validation?: {
    minLength?: number;
    maxLength?: number;
    pattern?: string;
    min?: number;
    max?: number;
  };
}

export interface InvoiceProcessingResult {
  success: boolean;
  fileName: string;
  data?: any;
  errors: InvoiceError[];
  s3Key?: string;
  s3Url?: string;
  validatedData?: {
    ruc_supplier: string;
    number: string;
    ruc: string;
    total: string;
    issuedAt: string;
    currency?: string;
    subtotal?: string;
    tax?: string;
    payment_method?: string;
    duedate?: string;
    reference?: string;
    detraction?: string;
    name_debtor?: string;
    direction?: string;
    description?: string;
    percentage_detraction?: string;
    percentage_detraction_total?: string;
    detractionName?: string;
  };
  xmlMappedData?: any; // Datos completos mapeados del XML según los mappers
}

export interface IndividualInvoiceResult {
  cid: string;
  success: boolean;
  error?: string;
  data?: {
    fileName: string;
    s3Key?: string;
    s3Url?: string;
    invoiceNumber: string;
    supplierRuc: string;
    clientRuc: string;
    totalAmount: string;
  };
}

export interface InvoiceError {
  code: string;
  message: string;
  line?: number;
  field?: string;
}

export interface InvoiceProcessingResponse {
  success: boolean;
  status: number;
  message: string;
  auditLogId?: string;
  data: {
    totalFiles: number;
    successfulFiles: number;
    failedFiles: number;
    results: InvoiceProcessingResult[];
    individualResults?: IndividualInvoiceResult[];
    s3Files?: Array<{
      originalName: string;
      s3Key?: string;
      s3Url?: string;
      size: number;
      uploadedAt: Date;
      validationStatus: 'valid' | 'invalid';
      validationErrors?: string[];
    }>;
    extractedData?: Array<{
      fileName: string;
      s3Key?: string | null;
      validationData: {
        ruc_supplier: string;
        number: string;
        ruc: string;
        total: string;
        issuedAt: string;
        currency?: string;
        subtotal?: string;
        tax?: string;
        payment_method?: string;
        duedate?: string;
        reference?: string;
        detraction?: string;
        name_debtor?: string;
        direction?: string;
        description?: string;
        percentage_detraction?: string;
        percentage_detraction_total?: string;
        detractionName?: string;
      } | null; // Puede ser null si no se pudo extraer
      xmlMappedData: any; // Todos los datos mapeados del XML
      validationPassed: boolean;
      validationErrors: string[];
    }>;
    validationSummary?: {
      validFiles: number;
      invalidFiles: number;
      validationErrors: Array<{
        fileName: string;
        error: string;
        field?: string;
        cid?: string;
      }>;
    };
    summary?: {
      validFiles: string[];
      invalidFiles: string[];
      totalErrors: number;
    };
    sunatInvoiceData?: CavaliSunatInvoiceInfo | null; // Información de facturas consultada desde Cavali
    cavaliIntegration?: {
      success: boolean;
      cavaliProcessId?: number;
      cavaliResultCode?: number;
      cavaliMessage?: string;
      error?: string;
    };
    idProceso?: number;
    internalSuccess?: boolean;
  };
  cavaliAccessToken?: string | null; // AccessToken de Cavali (solo en respuesta)
}

export interface CavaliSunatInvoiceInfo {
  idProceso?: number; // Identificador del proceso
  resultCode?: string; // "0" cuando la ejecución es correcta
  message?: string; // "Se inició el proceso de registro de facturas"
}

export interface InvoiceConfiguration {
  maxFileSize: number;      // Tamaño máximo en bytes
  maxFiles: number;         // Número máximo de archivos
  allowedExtensions: string[];
  mappers: InvoiceMapper[];
  businessRules?: {
    [key: string]: (data: any) => InvoiceError | null;
  };
}

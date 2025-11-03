export interface CavaliLoginResponse {
  success: boolean;
  data?: any;
  status: number;
  message: string;
  error?: any;
}

export interface CavaliGenericResponse {
  success: boolean;
  data?: any;
  status: number;
  message?: string;
  error?: any;
  rawResponse?: any;
}

export interface CavaliInvoiceDetail {
  invoice: {
    invoiceType: string; // "01" | "02" - 01: Factura comercial, 02: Recibo por honorarios
    providerRuc: number; // RUC del proveedor (10000000000 - 99999999999)
    series: string; // Serie de 4 caracteres, completar con ceros a la izquierda
    numeration: number; // Numeración de factura (1 - 99999999)
      additionalFieldOne?: any; // Campo adicional 1 (opcional, cualquier valor)
  additionalFieldTwo?: any; // Campo adicional 2 (opcional, cualquier valor)
  };
}

export interface CavaliSunatInvoiceRequest {
  invoiceDetail: CavaliInvoiceDetail[];
}

export interface CavaliSunatInvoiceResponse extends CavaliGenericResponse {
  data?: {
    redeemInvoiceResponse?: {
      idProceso?: number; // Identificador del proceso
      resultCode?: string; // "0" cuando la ejecución es correcta
      message?: string; // "Se inició el proceso de registro de facturas"
    };
  };
}

export interface CavaliInvoiceProcessingResponse {
  success: boolean;
  status: number;
  message: string;
  data: {
    totalFiles: number;
    successfulFiles: number;
    failedFiles: number;
    cavaliResponse?: {
      idProceso: number;
      resultCode: number;
      message: string;
    } | null;
    cavaliSuccess?: boolean;
    results: Array<{
      success: boolean;
      fileName: string;
      data?: any;
      errors?: Array<{
        type: string;
        field: string;
        message: string;
      }>;
    }>;
    summary: {
      validFiles: string[];
      invalidFiles: string[];
      totalErrors: number;
    };
  };
}

export interface CavaliResponseFields {
  idProceso?: number;
  resultCode?: number;
  message?: string;
  statusCode?: number;
}

export class CavaliResponseHelper {
  /**
   * Crea campos por defecto para errores de Cavali
   */
  static createDefaultErrorFields(statusCode?: number): CavaliResponseFields {
    return {
      idProceso: 0,
      resultCode: -1,
      message: '',
      statusCode: statusCode || 500,
    };
  }

  /**
   * Extrae campos de respuesta de Cavali con fallback a valores por defecto
   */
  static extractResponseFields(cavaliResponse: any, statusCode?: number): CavaliResponseFields {
    if (!cavaliResponse) {
      return this.createDefaultErrorFields(statusCode);
    }

    const extractedStatusCode = cavaliResponse.status || cavaliResponse.statusCode || statusCode;
    
    if (!cavaliResponse.data) {
      return this.createDefaultErrorFields(extractedStatusCode);
    }

    const data = cavaliResponse.data;
    
    if (data.redeemInvoiceResponse) {
      return {
        idProceso: data.redeemInvoiceResponse.idProceso,
        resultCode: data.redeemInvoiceResponse.resultCode ? Number(data.redeemInvoiceResponse.resultCode) : undefined,
        message: data.redeemInvoiceResponse.message || '',
        statusCode: extractedStatusCode,
      };
    }

    if (data.idProceso !== undefined || data.resultCode !== undefined) {
      return {
        idProceso: data.idProceso,
        resultCode: data.resultCode,
        message: data.message || '',
        statusCode: extractedStatusCode,
      };
    }

    if (data.response) {
      return {
        idProceso: data.response.idProceso,
        resultCode: data.response.resultCode,
        message: data.response.message || '',
        statusCode: extractedStatusCode,
      };
    }

    return this.createDefaultErrorFields(extractedStatusCode);
  }

  /**
   * Extrae campos de respuesta raw de Cavali con fallback a valores por defecto
   */
  static extractRawResponseFields(rawResponse: any, statusCode?: number): CavaliResponseFields {
    if (!rawResponse) {
      return this.createDefaultErrorFields(statusCode);
    }

    if (rawResponse.idProceso !== undefined || rawResponse.resultCode !== undefined) {
      return {
        idProceso: rawResponse.idProceso,
        resultCode: rawResponse.resultCode,
        message: rawResponse.message || '',
        statusCode,
      };
    }

    if (rawResponse.redeemInvoiceResponse) {
      return {
        idProceso: rawResponse.redeemInvoiceResponse.idProceso,
        resultCode: rawResponse.redeemInvoiceResponse.resultCode ? Number(rawResponse.redeemInvoiceResponse.resultCode) : undefined,
        message: rawResponse.redeemInvoiceResponse.message || '',
        statusCode,
      };
    }

    if (rawResponse.response) {
      return {
        idProceso: rawResponse.response.idProceso,
        resultCode: rawResponse.response.resultCode,
        message: rawResponse.response.message || '',
        statusCode,
      };
    }

    return this.createDefaultErrorFields(statusCode);
  }

  /**
   * Asegura que todos los campos estén presentes con valores por defecto si es necesario
   */
  static ensureFields(cavaliFields: CavaliResponseFields, statusCode?: number): CavaliResponseFields {
    const defaults = this.createDefaultErrorFields(statusCode);
    return {
      idProceso: cavaliFields.idProceso ?? defaults.idProceso,
      resultCode: cavaliFields.resultCode ?? defaults.resultCode,
      message: cavaliFields.message ?? defaults.message,
      statusCode: cavaliFields.statusCode ?? defaults.statusCode,
    };
  }
} 
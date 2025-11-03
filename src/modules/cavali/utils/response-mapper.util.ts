import { InvoiceProcessingResponseDto, InvoiceAdditionalResponseDto, TransferAccountantResponseDto } from '../dto/api-response.dto';
import { GetSunatInvoiceResponseDto } from '../dto/get-sunat-invoice.dto';
import { StartACVResponseDto } from '../dto/start-acv-response.dto';
import { InvoiceProcessingResponse } from '../../../interfaces/invoice.interface';
import { CavaliAddInvoiceInformationResponse } from '../interfaces/add-invoice-information.interface';
import { CavaliTransferAccountantResponse } from '../interfaces/transfer-accountant-response.interface';
import { CavaliStartACVResponse } from '../interfaces/start-acv.interface';
import { CavaliGetProcessResponse } from '../interfaces/get-process.interface';
import { GetProcessResponseDto } from '../dto/get-process.dto';
import { GetProcessData } from '../interfaces/get-process.interface';

interface CavaliResponseFields {
  idProceso?: number;
  resultCode?: number;
  message?: string;
}

export class ResponseMapper {
  private static extractCavaliResponseFields(cavaliResponse: any): CavaliResponseFields {
    if (!cavaliResponse) {
      return {
        idProceso: 0,
        resultCode: -1,
        message: ''
      };
    }

    const rawResponse = cavaliResponse.rawResponse;
    const data = cavaliResponse.data;

    if (rawResponse) {
      if (rawResponse.idProceso !== undefined || rawResponse.resultCode !== undefined) {
        return {
          idProceso: rawResponse.idProceso,
          resultCode: rawResponse.resultCode,
          message: rawResponse.message || '',
        };
      }

      if (rawResponse.redeemInvoiceResponse) {
        return {
          idProceso: rawResponse.redeemInvoiceResponse.idProceso,
          resultCode: rawResponse.redeemInvoiceResponse.resultCode ? Number(rawResponse.redeemInvoiceResponse.resultCode) : undefined,
          message: rawResponse.redeemInvoiceResponse.message || '',
        };
      }

      if (rawResponse.response) {
        if (rawResponse.response.Process) {
          return {
            idProceso: rawResponse.response.Process.idProcess,
            resultCode: 0,
            message: `Proceso ${rawResponse.response.Process.idProcess} consultado exitosamente`,
          };
        }
        
        return {
          idProceso: rawResponse.response.idProceso,
          resultCode: rawResponse.response.resultCode,
          message: rawResponse.response.message || '',
        };
      }
    }

    if (data) {
      if (data.idProceso !== undefined || data.resultCode !== undefined) {
        return {
          idProceso: data.idProceso,
          resultCode: data.resultCode,
          message: data.message || '',
        };
      }

      if (data.redeemInvoiceResponse) {
        return {
          idProceso: data.redeemInvoiceResponse.idProceso,
          resultCode: data.redeemInvoiceResponse.resultCode ? Number(data.redeemInvoiceResponse.resultCode) : undefined,
          message: data.redeemInvoiceResponse.message || '',
        };
      }

      if (data.response) {
        if (data.response.Process) {
          return {
            idProceso: data.response.Process.idProcess,
            resultCode: 0,
            message: `Proceso ${data.response.Process.idProcess} consultado exitosamente`,
          };
        }
        
        return {
          idProceso: data.response.idProceso,
          resultCode: data.response.resultCode,
          message: data.response.message || '',
        };
      }
    }

    return {
      idProceso: 0,
      resultCode: -1,
      message: ''
    };
  }

  static mapInvoiceProcessingResponse(
    internalResponse: InvoiceProcessingResponse,
    processNumber: number,
    auditLogId: string,
    cavaliSuccess: boolean
  ): InvoiceProcessingResponseDto {
    return {
      success: internalResponse.success && cavaliSuccess,
      message: cavaliSuccess 
        ? 'Facturas procesadas y enviadas a Cavali exitosamente'
        : 'Facturas procesadas pero falló el envío a Cavali',
      status: internalResponse.status,
      data: {
        idProceso: cavaliSuccess ? processNumber : 0,
        auditLogId,
        validationSummary: {
          totalFiles: internalResponse.data.totalFiles,
          successfulFiles: internalResponse.data.successfulFiles,
          failedFiles: internalResponse.data.failedFiles,
          validFiles: internalResponse.data.validationSummary?.validFiles || 0,
          invalidFiles: internalResponse.data.validationSummary?.invalidFiles || 0,
          validationErrors: internalResponse.data.validationSummary?.validationErrors || []
        },
        internalSuccess: cavaliSuccess
      }
    };
  }

  static mapInvoiceAdditionalResponse(
    cavaliResponse: CavaliAddInvoiceInformationResponse,

    auditLogId: string,
    invoiceCount: number
  ): InvoiceAdditionalResponseDto {
    const cavaliFields = this.extractCavaliResponseFields(cavaliResponse);
    
    return {
      success: cavaliResponse.success,
      message: cavaliResponse.success 
        ? 'Información adicional de facturas enviada a Cavali exitosamente'
        : 'Error al enviar información adicional a Cavali',
      status: cavaliResponse.status,
      data: {
  
        auditLogId,
        invoiceCount,
        internalSuccess: cavaliResponse.success,
        idProceso: cavaliFields.idProceso,
      }
    };
  }

  static mapTransferAccountantResponse(
    cavaliResponse: CavaliTransferAccountantResponse,
    processNumber: number,
    auditLogId: string,
    transferCount: number
  ): TransferAccountantResponseDto {
    const cavaliFields = this.extractCavaliResponseFields(cavaliResponse);
    
    return {
      success: cavaliResponse.success,
      message: cavaliResponse.success 
        ? 'Transferencias contables enviadas a Cavali exitosamente'
        : 'Error al enviar transferencias contables a Cavali',
      status: cavaliResponse.success ? 200 : 500,
      data: {
        processNumber,
        auditLogId,
        transferCount,
        internalSuccess: cavaliResponse.success,
        idProceso: cavaliFields.idProceso,
      }
    };
  }

  static mapErrorResponse(
    error: any,
    auditLogId: string,
    message: string
  ): any {
    const cavaliFields = this.extractCavaliResponseFields(error.response);
    
    return {
      success: false,
      message,
      status: error.status ?? 500,
      data: {
        auditLogId,
        internalSuccess: false,
        idProceso: cavaliFields.idProceso,
      }
    };
  }

  static mapGetSunatInvoiceResponse(
    cavaliResponse: any,
    processNumber: number,
    auditLogId: string,
    invoiceCount: number
  ): GetSunatInvoiceResponseDto {
    const cavaliFields = this.extractCavaliResponseFields(cavaliResponse);
    
    return {
      success: cavaliResponse.success,
      message: cavaliResponse.success 
        ? 'Consulta de facturas SUNAT enviada exitosamente'
        : 'Error al enviar consulta de facturas SUNAT',
      status: cavaliResponse.status,
      data: {
        processNumber,
        auditLogId,
        invoiceCount,
        internalSuccess: cavaliResponse.success,
        idProceso: cavaliFields.idProceso,
      }
    };
  }

  static mapStartACVResponse(
    cavaliResponse: CavaliStartACVResponse,
    auditLogId: string,
    invoiceCount: number,
    failedInvoices: number = 0
  ): StartACVResponseDto {
    const cavaliFields = this.extractCavaliResponseFields(cavaliResponse);
    
    return {
      success: cavaliResponse.success,
      message: cavaliResponse.success 
        ? 'Proceso de anotación de cuenta iniciado exitosamente'
        : 'Error al iniciar proceso de anotación de cuenta',
      status: cavaliResponse.status,
      data: {
        auditLogId,
        invoiceCount,
        failedInvoices,
        internalSuccess: cavaliResponse.success,
        idProceso: cavaliFields.idProceso,
      }
    };
  }

  static mapGetProcessResponse(
    cavaliResponse: CavaliGetProcessResponse,
    auditLogId: string,
    idProcess: number
  ): GetProcessResponseDto {
    return {
      success: cavaliResponse.success,
      message: cavaliResponse.success 
        ? 'Proceso consultado exitosamente'
        : 'Error al consultar proceso en Cavali',
      status: cavaliResponse.status,
      data: {
        idProceso: cavaliResponse.success ? (cavaliResponse.data?.response?.Process?.idProcess ?? 0) : 0,
        auditLogId,
        processData: cavaliResponse.data?.response?.Process as any,
        internalSuccess: cavaliResponse.success,
      }
    };
  }
} 
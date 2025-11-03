import { Injectable } from '@nestjs/common';
import { ValidationError } from '../../../common/errors';
import { ProcessInvoicesRequestDto } from '../dto/process-invoices.dto';

@Injectable()
export class ProcessInvoicesValidatorService {
  private validateBase64(base64: string): void {
    if (!base64 || typeof base64 !== 'string') {
      throw new ValidationError('El campo base64 es requerido y debe ser una cadena de texto');
    }
    
    try {
      const decoded = Buffer.from(base64, 'base64');
      if (decoded.length === 0) {
        throw new ValidationError('El contenido base64 está vacío');
      }
    } catch (error) {
      throw new ValidationError('El contenido base64 no es válido');
    }
  }

  private validateCid(cid: string): void {
    if (!cid || typeof cid !== 'string') {
      throw new ValidationError('El campo cid es requerido');
    }
    
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
    if (!uuidRegex.test(cid)) {
      throw new ValidationError('El campo cid debe ser un UUID-V4 válido');
    }
  }

  private validateOptionalString(value: string | undefined, fieldName: string, maxLength: number = 100): void {
    if (value !== undefined && value !== null) {
      if (typeof value !== 'string') {
        throw new ValidationError(`El campo ${fieldName} debe ser una cadena de texto`);
      }
      if (value.length > maxLength) {
        throw new ValidationError(`El campo ${fieldName} no puede tener más de ${maxLength} caracteres`);
      }
    }
  }

  validateProcessInvoicesRequest(data: ProcessInvoicesRequestDto): ProcessInvoicesRequestDto {
    if (!data.invoices || !Array.isArray(data.invoices)) {
      throw new ValidationError('El campo invoices es requerido y debe ser un array');
    }

    if (data.invoices.length === 0) {
      throw new ValidationError('Se requiere al menos una factura');
    }

    if (data.invoices.length > 100) {
      throw new ValidationError('Se permite un máximo de 100 facturas por solicitud');
    }

    const validationErrors: Array<{ index: number; cid: string; error: string }> = [];

    data.invoices.forEach((invoice, index) => {
      try {
        this.validateBase64(invoice.base64);
        
        if (!invoice.data) {
          throw new ValidationError('El campo data es requerido');
        }
        
        this.validateCid(invoice.data.cid);
        this.validateOptionalString(invoice.data.ruc, 'ruc', 20);
        this.validateOptionalString(invoice.data.serie, 'serie', 20);
        this.validateOptionalString(invoice.data.number, 'number', 20);
        this.validateOptionalString(invoice.data.ubigeo, 'ubigeo', 10);
        
      } catch (error) {
        const cid = invoice.data?.cid || 'unknown';
        validationErrors.push({
          index: index + 1,
          cid,
          error: error.message
        });
      }
    });

    if (validationErrors.length > 0) {
      const errorMessages = validationErrors.map(err => 
        `Error de validación en la factura ${err.index} (CID: ${err.cid}): ${err.error}`
      ).join('; ');
      throw new ValidationError(errorMessages);
    }

    return data;
  }
} 
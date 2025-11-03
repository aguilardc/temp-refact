import { Injectable } from '@nestjs/common';
import { ValidationError } from '../../../common/errors';
import { StartACVRequestDto } from '../dto/start-acv.dto';

@Injectable()
export class StartACVValidatorService {
  
  private validateRuc(ruc: number): void {
    const rucString = ruc.toString();
    if (rucString.length !== 11) {
      throw new ValidationError(`El RUC debe tener exactamente 11 dígitos. Se recibió: ${rucString.length} dígitos`);
    }
    if (ruc < 10000000000 || ruc > 99999999999) {
      throw new ValidationError(`El RUC debe estar entre 10000000000 y 99999999999. Se recibió: ${ruc}`);
    }
  }

  private validateSeriesFormat(series: string): string {
    if (series.length > 4) {
      throw new ValidationError(`La serie "${series}" no puede tener más de 4 caracteres`);
    }
    
    return series.padStart(4, '0');
  }

  private validateStringLength(value: string, fieldName: string, minLength: number, maxLength: number): void {
    if (value && (value.length < minLength || value.length > maxLength)) {
      throw new ValidationError(`El campo ${fieldName} debe tener entre ${minLength} y ${maxLength} caracteres. Se recibió: ${value.length} caracteres`);
    }
  }

  private validateInvoiceCode(invoice: any): void {
    this.validateRuc(invoice.providerRuc);

    if (!invoice.series) {
      throw new ValidationError('La serie de la factura es requerida');
    }

    if (!invoice.numeration || typeof invoice.numeration !== 'number') {
      throw new ValidationError('La numeración de la factura es requerida y debe ser un número');
    }

    if (invoice.authorizationNumber) {
      this.validateStringLength(invoice.authorizationNumber, 'authorizationNumber', 1, 20);
    }

    if (!invoice.invoiceType) {
      throw new ValidationError('El tipo de factura es requerido');
    }

    if (!['01', '02'].includes(invoice.invoiceType)) {
      throw new ValidationError('El tipo de factura debe ser 01 (Factura Comercial) o 02 (Recibo por Honorarios)');
    }
  }

  private validateAdditionalFields(invoice: any): void {
    if (invoice.additionalFieldOne) {
      this.validateStringLength(invoice.additionalFieldOne, 'additionalFieldOne', 1, 100);
    }

    if (invoice.additionalFieldTwo) {
      this.validateStringLength(invoice.additionalFieldTwo, 'additionalFieldTwo', 1, 100);
    }
  }

  validateStartACVRequest(data: StartACVRequestDto): StartACVRequestDto {
    const { invoices } = data;
    
    if (!invoices || !Array.isArray(invoices)) {
      throw new ValidationError('El campo invoices es requerido y debe ser un array');
    }

    if (invoices.length === 0) {
      throw new ValidationError('Se requiere al menos un CID de factura');
    }

    if (invoices.length > 1000) {
      throw new ValidationError('Se permite un máximo de 1000 CIDs por solicitud');
    }

    invoices.forEach((cid, index) => {
      if (!cid || typeof cid !== 'string') {
        throw new ValidationError(`El CID en la posición ${index + 1} es requerido y debe ser una cadena de texto`);
      }
    });

    const duplicateCids = invoices.filter((cid, index) => invoices.indexOf(cid) !== index);
    if (duplicateCids.length > 0) {
      const uniqueDuplicates = [...new Set(duplicateCids)];
      const duplicateMessage = uniqueDuplicates.length === 1 
        ? `El CID ${uniqueDuplicates[0]} está duplicado en la solicitud`
        : `Los CIDs ${uniqueDuplicates.join(', ')} están duplicados en la solicitud`;
      throw new ValidationError(duplicateMessage);
    }

    return data;
  }

  validateTransformedACVData(data: any): any {
    const { invoiceDetail } = data;
    
    if (!invoiceDetail?.invoice) {
      throw new ValidationError('El campo invoiceDetail.invoice es requerido');
    }

    const invoices = invoiceDetail.invoice;
    
    if (invoices.length === 0) {
      throw new ValidationError('Se requiere al menos una factura');
    }

    if (invoices.length > 1000) {
      throw new ValidationError('Se permite un máximo de 1000 facturas por solicitud');
    }

    invoices.forEach((invoice: any, index: number) => {
      try {
        this.validateInvoiceCode(invoice);
        invoice.series = this.validateSeriesFormat(invoice.series);
        this.validateAdditionalFields(invoice);

      } catch (error) {
        throw new ValidationError(`Error de validación en la factura ${index + 1}: ${error.message}`);
      }
    });

    return data;
  }
} 
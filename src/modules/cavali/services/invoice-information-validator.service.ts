import { Injectable } from '@nestjs/common';
import { ValidationError } from '../../../common/errors';
import { AddInvoiceInformationDto } from '../dto/add-invoice-information.dto';
import { DateTimeHelper } from '../../../common/constants/datetime.constants';

@Injectable()
export class InvoiceInformationValidatorService {
  
  private isValidDateFormat(date: string): boolean {
    const dateRegex = /^\d{2}\/\d{2}\/\d{4}$/;
    return dateRegex.test(date);
  }

  private isDateBeforeOrEqualToday(dateString: string): boolean {
    const [day, month, year] = dateString.split('/').map(Number);
    const inputDate = new Date(year, month - 1, day);
    const today = DateTimeHelper.now().toDate();
    today.setHours(23, 59, 59, 999);
    
    return inputDate <= today;
  }

  private validateSeriesFormat(series: string): string {
    if (series.length > 4) {
      throw new ValidationError(`La serie "${series}" no puede tener más de 4 caracteres`);
    }
    
    return series.padStart(4, '0');
  }

  private validateLocationCode(code: string, fieldName: string): void {
    if (code && code.length !== 2) {
      throw new ValidationError(`El campo ${fieldName} debe tener exactamente 2 caracteres. Se recibió: ${code}`);
    }
  }

  private validateStringLength(value: string, fieldName: string, minLength: number, maxLength: number): void {
    if (value && (value.length < minLength || value.length > maxLength)) {
      throw new ValidationError(`El campo ${fieldName} debe tener entre ${minLength} y ${maxLength} caracteres. Se recibió: ${value.length} caracteres`);
    }
  }

  private validatePaymentDetail(paymentDetail: any): void {
    if (!paymentDetail?.payment) {
      return;
    }

    if (!Array.isArray(paymentDetail.payment)) {
      throw new ValidationError('El detalle de pagos (paymentDetail.payment) debe ser un arreglo');
    }

    if (paymentDetail.payment.length > 24) {
      throw new ValidationError('El detalle de pagos no puede tener más de 24 cuotas');
    }

    paymentDetail.payment.forEach((payment: any, index: number) => {
      if (!payment.number || typeof payment.number !== 'number') {
        throw new ValidationError(`El número de cuota ${index + 1} es requerido y debe ser un número`);
      }

      if (!payment.netAmount || typeof payment.netAmount !== 'number' || payment.netAmount <= 0) {
        throw new ValidationError(`El monto neto de la cuota ${index + 1} es requerido y debe ser mayor a 0`);
      }

      if (!payment.paymentDate || !this.isValidDateFormat(payment.paymentDate)) {
        throw new ValidationError(`La fecha de pago de la cuota ${index + 1} es requerida y debe tener formato DD/MM/YYYY`);
      }

      if (!this.isDateBeforeOrEqualToday(payment.paymentDate)) {
        throw new ValidationError(`La fecha de pago de la cuota ${index + 1} debe ser menor o igual a la fecha actual`);
      }
    });
  }

  private validateRuc(ruc: number): void {
    const rucString = ruc.toString();
    if (rucString.length !== 11) {
      throw new ValidationError(`El RUC debe tener exactamente 11 dígitos. Se recibió: ${rucString.length} dígitos`);
    }
    if (ruc < 10000000000 || ruc > 99999999999) {
      throw new ValidationError(`El RUC debe estar entre 10000000000 y 99999999999. Se recibió: ${ruc}`);
    }
  }

  private validateDatesBeforeToday(invoice: any): void {
    const datesToValidate = ['deliverDateAcq', 'aceptedDate'];
    
    datesToValidate.forEach(dateField => {
      const dateValue = invoice[dateField];
      if (dateValue && !this.isDateBeforeOrEqualToday(dateValue)) {
        throw new ValidationError(`La fecha ${dateField} debe ser menor o igual a la fecha actual. Se recibió: ${dateValue}`);
      }
    });
  }

  private validateInvoiceCode(invoiceCode: any): void {
    if (!invoiceCode) {
      throw new ValidationError('El código de factura (invoiceCode) es requerido');
    }

    this.validateRuc(invoiceCode.providerRuc);

    if (!invoiceCode.series) {
      throw new ValidationError('La serie de la factura es requerida');
    }

    if (!invoiceCode.numeration || typeof invoiceCode.numeration !== 'number') {
      throw new ValidationError('La numeración de la factura es requerida y debe ser un número');
    }

    if (invoiceCode.authorizationNumber) {
      this.validateStringLength(invoiceCode.authorizationNumber, 'authorizationNumber', 1, 20);
    }

    if (!invoiceCode.invoiceType) {
      throw new ValidationError('El tipo de factura es requerido');
    }

    if (!['01', '02'].includes(invoiceCode.invoiceType)) {
      throw new ValidationError('El tipo de factura debe ser 01 (Factura Comercial) o 02 (Recibo por Honorarios)');
    }
  }

  private validateLocationFields(invoice: any): void {
    const locationFields = [
      { field: 'department', name: 'departamento del proveedor' },
      { field: 'province', name: 'provincia del proveedor' },
      { field: 'district', name: 'distrito del proveedor' },
      { field: 'acqDepartment', name: 'departamento del comprador' },
      { field: 'acqProvince', name: 'provincia del comprador' },
      { field: 'acqDistrict', name: 'distrito del comprador' }
    ];

    locationFields.forEach(({ field, name }) => {
      if (invoice[field]) {
        this.validateLocationCode(invoice[field], name);
      }
    });
  }

  private validateAdditionalFields(invoice: any): void {
    if (invoice.otherOne) {
      this.validateStringLength(invoice.otherOne, 'otherOne', 1, 255);
    }

    if (invoice.otherTwo) {
      this.validateStringLength(invoice.otherTwo, 'otherTwo', 1, 255);
    }

    if (invoice.additionalFieldOne) {
      this.validateStringLength(invoice.additionalFieldOne, 'additionalFieldOne', 1, 100);
    }

    if (invoice.additionalFieldTwo) {
      this.validateStringLength(invoice.additionalFieldTwo, 'additionalFieldTwo', 1, 100);
    }
  }

  validateInvoiceInformation(data: AddInvoiceInformationDto): AddInvoiceInformationDto {
    const { invoiceInformationAdditionalDetail } = data;
    
    if (!invoiceInformationAdditionalDetail?.invoiceInformationAdditional) {
      throw new ValidationError('El campo invoiceInformationAdditionalDetail.invoiceInformationAdditional es requerido');
    }

    const invoices = invoiceInformationAdditionalDetail.invoiceInformationAdditional;
    
    if (invoices.length === 0) {
      throw new ValidationError('Se requiere al menos una factura');
    }

    if (invoices.length > 100) {
      throw new ValidationError('Se permite un máximo de 100 facturas por solicitud');
    }

    invoices.forEach((invoice, index) => {
      try {
        this.validateInvoiceCode(invoice.invoiceCode);
        invoice.invoiceCode.series = this.validateSeriesFormat(invoice.invoiceCode.series);

        this.validateLocationFields(invoice);
        this.validateAdditionalFields(invoice);
        this.validatePaymentDetail(invoice.paymentDetail);
        this.validateDatesBeforeToday(invoice);

        const dateFields = ['expirationDate', 'deliverDateAcq', 'aceptedDate', 'paymentDate'];
        dateFields.forEach(field => {
          const dateValue = invoice[field as keyof typeof invoice] as string;
          if (dateValue && !this.isValidDateFormat(dateValue)) {
            throw new ValidationError(`El campo ${field} debe estar en formato DD/MM/YYYY. Se recibió: ${dateValue}`);
          }
        });

      } catch (error) {
        throw new ValidationError(`Error de validación en la factura ${index + 1}: ${error.message}`);
      }
    });

    return data;
  }

  validatePaymentSum(invoice: any, expectedTotal?: number): boolean {
    if (!invoice.paymentDetail?.payment) {
      return true;
    }

    const totalPayments = invoice.paymentDetail.payment.reduce(
      (sum: number, payment: any) => sum + payment.netAmount,
      0
    );

    if (expectedTotal && Math.abs(totalPayments - expectedTotal) > 0.01) {
      throw new ValidationError(
        `La suma de los pagos (${totalPayments}) no coincide con el total esperado (${expectedTotal})`
      );
    }

    return true;
  }
}

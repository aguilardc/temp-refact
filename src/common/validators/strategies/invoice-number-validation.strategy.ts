import { Injectable, Logger } from '@nestjs/common';
import { ValidationStrategy, ValidationContext, ValidationResult } from '../../interfaces/validation.interface';

@Injectable()
export class InvoiceNumberValidationStrategy implements ValidationStrategy<string | number> {
  private readonly logger = new Logger(InvoiceNumberValidationStrategy.name);

  validate(data: string | number, context?: ValidationContext): ValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];

    this.logger.debug(`[INVOICE_NUMBER_VALIDATOR] Validating invoice number: ${data}, type: ${typeof data}`);

    if (!data || data === undefined || data === null) {
      errors.push(`Número de factura inválido: ${data || 'no encontrado'}. Debe seguir el formato E001-XXX.`);
      return { isValid: false, errors, warnings };
    }

    try {
      const numberStr = String(data).trim();
      this.logger.debug(`[INVOICE_NUMBER_VALIDATOR] Converted to string: "${numberStr}"`);

      if (!/^[A-Z0-9]{4}-(?!0+$)\d{1,8}$/.test(numberStr)) {
        errors.push(`Número de factura inválido: ${numberStr}. Debe seguir el formato E001-XXX.`);
        return { isValid: false, errors, warnings };
      }

      const match = numberStr.match(/^[a-zA-Z]{1}(\d{3,})-(\d+)$/);
      if (match) {
        const series = match[1];
        const number = match[2];

        if (parseInt(number, 10) === 0) {
          errors.push(`Número de factura inválido: ${numberStr}. El correlativo no puede ser 0.`);
          return { isValid: false, errors, warnings };
        }

        const seriesNumber = parseInt(series, 10);
        if (seriesNumber < 1 || seriesNumber > 999) {
          warnings.push(`Serie de factura inusual: ${series}. Verificar si es correcta.`);
        }

        if (number.length > 8) {
          warnings.push(`Correlativo muy largo: ${number}. Verificar formato.`);
        }
      }

      this.logger.debug(`[INVOICE_NUMBER_VALIDATOR] Validation successful for invoice number: ${numberStr}`);
      return { isValid: true, errors, warnings };

    } catch (error) {
      this.logger.error(`[INVOICE_NUMBER_VALIDATOR] Error validating invoice number:`, error);
      errors.push(`Error al validar número de factura: ${error.message}`);
      return { isValid: false, errors, warnings };
    }
  }

  getStrategyName(): string {
    return 'InvoiceNumberValidationStrategy';
  }
} 
import { Injectable } from '@nestjs/common';
import { ValidationStrategy, ValidationContext, ValidationResult } from '../../interfaces/validation.interface';
import { DateTimeHelper, DATE_FORMATS } from '../../constants/datetime.constants';

@Injectable()
export class DateValidationStrategy implements ValidationStrategy {
  validate(value: any, context: ValidationContext): ValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];

    if (!value) {
      return {
        isValid: true,
        errors,
        warnings,
      };
    }

    const dateString = String(value);

    if (!DateTimeHelper.isValidDate(dateString, DATE_FORMATS.INVOICE_DATE)) {
      errors.push(`Fecha inválida: ${dateString}. Debe estar en formato YYYY-MM-DD`);
      return {
        isValid: false,
        errors,
        warnings,
      };
    }

    try {
      const inputDate = DateTimeHelper.parseInvoiceDate(dateString);
      const today = DateTimeHelper.now().toDate();
      
      const timeDiff = inputDate.getTime() - today.getTime();
      const daysDiff = Math.ceil(timeDiff / (1000 * 3600 * 24));

      if (daysDiff > 0) {
        warnings.push(`Fecha futura detectada: ${dateString}. Diferencia: ${daysDiff} días`);
      }

      if (daysDiff < -365) {
        warnings.push(`Fecha muy antigua detectada: ${dateString}. Diferencia: ${Math.abs(daysDiff)} días`);
      }

    } catch (error) {
      errors.push(`Error al procesar fecha: ${dateString}`);
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings,
    };
  }

  getStrategyName(): string {
    return 'DateValidationStrategy';
  }
} 
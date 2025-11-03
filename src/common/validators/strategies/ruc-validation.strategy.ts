import { Injectable, Logger } from '@nestjs/common';
import { ValidationStrategy, ValidationContext, ValidationResult } from '../../interfaces/validation.interface';

@Injectable()
export class RucValidationStrategy implements ValidationStrategy<string | number> {
  private readonly logger = new Logger(RucValidationStrategy.name);

  validate(data: string | number, context?: ValidationContext): ValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];

    this.logger.debug(`[RUC_VALIDATOR] Validating RUC: ${data}, type: ${typeof data}`);

    if (!data || data === undefined || data === null) {
      errors.push(`RUC inválido: ${data || 'no encontrado'}. Debe tener 11 dígitos.`);
      return { isValid: false, errors, warnings };
    }

    try {
      const rucStr = String(data).trim();
      this.logger.debug(`[RUC_VALIDATOR] Converted to string: "${rucStr}"`);

      if (!/^\d{11}$/.test(rucStr)) {
        errors.push(`RUC inválido: ${rucStr}. Debe tener exactamente 11 dígitos.`);
        return { isValid: false, errors, warnings };
      }

      const rucNumber = parseInt(rucStr, 10);
      if (rucNumber < 10000000000 || rucNumber > 99999999999) {
        errors.push(`RUC inválido: ${rucStr}. Debe estar entre 10000000000 y 99999999999.`);
        return { isValid: false, errors, warnings };
      }

      if (context?.fieldName === 'providerRuc') {
        if (rucStr.startsWith('20')) {
          warnings.push('RUC del proveedor comienza con 20, verificar si es correcto');
        }
      }

      this.logger.debug(`[RUC_VALIDATOR] Validation successful for RUC: ${rucStr}`);
      return { isValid: true, errors, warnings };

    } catch (error) {
      this.logger.error(`[RUC_VALIDATOR] Error validating RUC:`, error);
      errors.push(`Error al validar RUC: ${error.message}`);
      return { isValid: false, errors, warnings };
    }
  }

  getStrategyName(): string {
    return 'RucValidationStrategy';
  }
} 
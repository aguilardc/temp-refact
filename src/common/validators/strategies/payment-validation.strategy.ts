import { Injectable, Logger } from '@nestjs/common';
import { ValidationStrategy, ValidationContext, ValidationResult } from '../../interfaces/validation.interface';

@Injectable()
export class PaymentValidationStrategy implements ValidationStrategy<any> {
  private readonly logger = new Logger(PaymentValidationStrategy.name);

  validate(data: any, context?: ValidationContext): ValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];

    this.logger.debug(`[PAYMENT_VALIDATOR] Validating payment data:`, data);

    if (!data || typeof data !== 'object') {
      errors.push('Datos de pago inválidos: debe ser un objeto válido');
      return { isValid: false, errors, warnings };
    }

    const { typePayment, numberQuota, paymentDetail, netAmount, paymentDate } = data;

    // Validar tipo de pago
    if (typePayment === undefined || ![0, 1].includes(typePayment)) {
      errors.push('Tipo de pago inválido: debe ser 0 (pago único) o 1 (pago en cuotas)');
      return { isValid: false, errors, warnings };
    }

    if (typePayment === 0) {
      // Validar pago único
      const singlePaymentResult = this.validateSinglePayment(data);
      if (!singlePaymentResult.isValid) {
        errors.push(...singlePaymentResult.errors);
      }
      if (singlePaymentResult.warnings) {
        warnings.push(...singlePaymentResult.warnings);
      }
    } else if (typePayment === 1) {
      // Validar pago en cuotas
      const installmentPaymentResult = this.validateInstallmentPayment(data);
      if (!installmentPaymentResult.isValid) {
        errors.push(...installmentPaymentResult.errors);
      }
      if (installmentPaymentResult.warnings) {
        warnings.push(...installmentPaymentResult.warnings);
      }
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings,
    };
  }

  private validateSinglePayment(data: any): ValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];
    const { numberQuota, paymentDetail, netAmount, paymentDate } = data;

    if (!netAmount) {
      errors.push('El monto neto (netAmount) es requerido cuando el tipo de pago es 0 (pago único)');
    } else {
      const amount = parseFloat(String(netAmount));
      if (isNaN(amount) || amount <= 0) {
        errors.push('El monto neto debe ser un número mayor a 0');
      }
    }

    if (!paymentDate) {
      errors.push('La fecha de pago (paymentDate) es requerida cuando el tipo de pago es 0 (pago único)');
    }

    if (numberQuota && numberQuota > 0) {
      errors.push('El número de cuotas (numberQuota) no debe proporcionarse cuando el tipo de pago es 0 (pago único)');
    }

    if (paymentDetail) {
      errors.push('Los detalles de pago (paymentDetail) no deben proporcionarse cuando el tipo de pago es 0 (pago único)');
    }

    return { isValid: errors.length === 0, errors, warnings };
  }

  private validateInstallmentPayment(data: any): ValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];
    const { numberQuota, paymentDetail, netAmount, paymentDate } = data;

    if (!paymentDetail?.payment?.length) {
      errors.push('Los detalles de pago (paymentDetail) son requeridos cuando el tipo de pago es 1 (pago en cuotas)');
    } else {
      // Validar que cada pago tenga los campos requeridos
      paymentDetail.payment.forEach((payment: any, index: number) => {
        if (!payment.netAmount) {
          errors.push(`El monto neto es requerido para el pago ${index + 1}`);
        } else {
          const amount = parseFloat(String(payment.netAmount));
          if (isNaN(amount) || amount <= 0) {
            errors.push(`El monto neto del pago ${index + 1} debe ser un número mayor a 0`);
          }
        }

        if (!payment.paymentDate) {
          errors.push(`La fecha de pago es requerida para el pago ${index + 1}`);
        }
      });
    }

    if (!numberQuota || numberQuota === 0) {
      errors.push('El número de cuotas (numberQuota) es requerido cuando el tipo de pago es 1 (pago en cuotas)');
    } else if (paymentDetail?.payment && paymentDetail.payment.length !== numberQuota) {
      errors.push(`El número de pagos (${paymentDetail.payment.length}) debe coincidir con el número de cuotas (${numberQuota})`);
    }

    if (netAmount) {
      errors.push('El monto neto (netAmount) no debe proporcionarse cuando el tipo de pago es 1 (pago en cuotas)');
    }

    if (paymentDate) {
      errors.push('La fecha de pago (paymentDate) no debe proporcionarse cuando el tipo de pago es 1 (pago en cuotas)');
    }

    return { isValid: errors.length === 0, errors, warnings };
  }

  getStrategyName(): string {
    return 'PaymentValidationStrategy';
  }
} 
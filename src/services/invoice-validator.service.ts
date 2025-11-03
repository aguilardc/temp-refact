import { Injectable, Logger } from '@nestjs/common';
import { DateTimeHelper, DATE_FORMATS } from '../common/constants/datetime.constants';
import { ValidationOrchestratorService } from '../common/validators/validation-orchestrator.service';
import { RucValidationStrategy } from '../common/validators/strategies/ruc-validation.strategy';
import { InvoiceNumberValidationStrategy } from '../common/validators/strategies/invoice-number-validation.strategy';
import { DateValidationStrategy } from '../common/validators/strategies/date-validation.strategy';
import { ValidationContext, ValidationResult } from '../common/interfaces/validation.interface';
import { InvoiceValidationResult } from '../interfaces/invoice-validation.interface';

@Injectable()
export class InvoiceValidatorService {
  private readonly logger = new Logger(InvoiceValidatorService.name);

  constructor(
    private readonly validationOrchestrator: ValidationOrchestratorService,
    private readonly rucValidationStrategy: RucValidationStrategy,
    private readonly invoiceNumberValidationStrategy: InvoiceNumberValidationStrategy,
    private readonly dateValidationStrategy: DateValidationStrategy,
  ) {
    this.initializeValidationRules();
  }

  /**
   * Inicializa las reglas de validación usando el patrón Strategy
   */
  private initializeValidationRules(): void {
    this.logger.debug('Initializing validation rules');

    // Registrar reglas para RUC del proveedor
    this.validationOrchestrator.registerValidationRule(
      'ruc_supplier',
      this.rucValidationStrategy,
      10, // Alta prioridad
      true
    );

    // Registrar reglas para número de factura
    this.validationOrchestrator.registerValidationRule(
      'number',
      this.invoiceNumberValidationStrategy,
      10, // Alta prioridad
      true
    );

    // Registrar reglas para RUC del cliente
    this.validationOrchestrator.registerValidationRule(
      'ruc',
      this.rucValidationStrategy,
      10, // Alta prioridad
      true
    );

    // Registrar reglas para fechas
    this.validationOrchestrator.registerValidationRule(
      'issuedAt',
      this.dateValidationStrategy,
      5, // Prioridad media
      true
    );

    this.logger.debug('Validation rules initialized successfully');
  }

  /**
   * Valida datos ya extraídos de una factura XML usando el nuevo sistema de estrategias
   */
  validateInvoiceData(extractedData: any, fileName: string): InvoiceValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];

    try {
      this.logger.debug(`[VALIDATOR] Starting validation for file: ${fileName}`);
      this.logger.debug(`[VALIDATOR] ExtractedData type: ${typeof extractedData}`);
      this.logger.debug(`[VALIDATOR] ExtractedData:`, extractedData);

      // Verificar que extractedData existe y tiene las propiedades necesarias
      if (!extractedData || typeof extractedData !== 'object') {
        errors.push('No se pudieron extraer datos del archivo XML');
        this.logger.warn(`[VALIDATOR] Invalid extracted data for ${fileName}`);
        return {
          isValid: false,
          errors,
          warnings,
        };
      }

      this.logger.debug(`[VALIDATOR] ExtractedData keys:`, Object.keys(extractedData));

      // Usar el orquestador para validar cada campo
      const context: ValidationContext = {
        fileName,
      };

      // Validar campos críticos primero
      const criticalFields = ['ruc_supplier', 'number', 'ruc_client'];
      for (const field of criticalFields) {
        if (extractedData[field] !== undefined) {
          const fieldResult = this.validationOrchestrator.validateField(
            field,
            extractedData[field],
            context
          );

          if (!fieldResult.isValid) {
            errors.push(...fieldResult.errors);
          }

          if (fieldResult.warnings) {
            warnings.push(...fieldResult.warnings);
          }
        } else {
          errors.push(`Campo requerido no encontrado: ${field}`);
        }
      }

      // Validar campos opcionales
      const optionalFields = ['issuedAt', 'total', 'currency', 'subtotal', 'tax'];
      for (const field of optionalFields) {
        if (extractedData[field] !== undefined) {
          const fieldResult = this.validationOrchestrator.validateField(
            field,
            extractedData[field],
            context
          );

          if (!fieldResult.isValid) {
            // Para campos opcionales, agregar como warnings en lugar de errores
            warnings.push(...fieldResult.errors);
          }

          if (fieldResult.warnings) {
            warnings.push(...fieldResult.warnings);
          }
        }
      }

      // Validaciones adicionales específicas del negocio
      const businessValidationResult = this.validateBusinessRules(extractedData, context);
      if (!businessValidationResult.isValid) {
        errors.push(...businessValidationResult.errors);
      }

      if (businessValidationResult.warnings) {
        warnings.push(...businessValidationResult.warnings);
      }

      return {
        isValid: errors.length === 0,
        errors,
        warnings,
        validatedData: extractedData,
      };

    } catch (error) {
      this.logger.error(`Error validating data for ${fileName}:`, error);
      errors.push(`Error al validar datos: ${error.message}`);
      
      return {
        isValid: false,
        errors,
        warnings,
      };
    }
  }

  /**
   * Valida reglas de negocio específicas que no se pueden manejar con estrategias simples
   */
  private validateBusinessRules(data: any, context: ValidationContext): ValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];

    // Validar que el RUC del proveedor y cliente sean diferentes
    if (data.ruc_supplier && data.ruc && data.ruc_supplier === data.ruc) {
      warnings.push('El RUC del proveedor y cliente son iguales. Verificar si es correcto.');
    }

    // Validar que el total sea un número válido si existe
    if (data.total !== undefined) {
      const totalNum = parseFloat(String(data.total));
      if (isNaN(totalNum) || totalNum < 0) {
        errors.push(`Total inválido: ${data.total}. Debe ser un número mayor o igual a 0.`);
      }
    }

    // Validar consistencia de moneda
    if (data.currency && !['PEN', 'USD', 'EUR'].includes(data.currency)) {
      warnings.push(`Moneda no reconocida: ${data.currency}. Monedas soportadas: PEN, USD, EUR`);
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings,
    };
  }

  /**
   * Habilita o deshabilita reglas de validación específicas
   */
  setValidationRuleEnabled(fieldName: string, strategyName: string, enabled: boolean): void {
    this.validationOrchestrator.setRuleEnabled(fieldName, strategyName, enabled);
    this.logger.debug(`Set validation rule ${strategyName} for field ${fieldName} to ${enabled ? 'enabled' : 'disabled'}`);
  }

  /**
   * Obtiene las reglas de validación para un campo específico
   */
  getFieldValidationRules(fieldName: string) {
    return this.validationOrchestrator.getFieldRules(fieldName);
  }
}

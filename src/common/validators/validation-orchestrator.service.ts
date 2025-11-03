import { Injectable, Logger } from '@nestjs/common';
import { ValidationStrategy, ValidationContext, ValidationResult, ValidationRule } from '../interfaces/validation.interface';

@Injectable()
export class ValidationOrchestratorService {
  private readonly logger = new Logger(ValidationOrchestratorService.name);
  private validationRules: Map<string, ValidationRule[]> = new Map();

  /**
   * Registra una regla de validación para un campo específico
   */
  registerValidationRule(
    fieldName: string, 
    strategy: ValidationStrategy, 
    priority: number = 1, 
    enabled: boolean = true
  ): void {
    if (!this.validationRules.has(fieldName)) {
      this.validationRules.set(fieldName, []);
    }

    const rules = this.validationRules.get(fieldName)!;
    rules.push({ rule: strategy, priority, enabled });
    
    // Ordenar por prioridad (mayor prioridad primero)
    rules.sort((a, b) => b.priority - a.priority);
    
    this.logger.debug(`Registered validation rule for field "${fieldName}": ${strategy.getStrategyName()}`);
  }

  /**
   * Valida un campo específico usando todas las reglas registradas
   */
  validateField(
    fieldName: string, 
    data: any, 
    context?: ValidationContext
  ): ValidationResult {
    const rules = this.validationRules.get(fieldName) || [];
    const errors: string[] = [];
    const warnings: string[] = [];

    this.logger.debug(`Validating field "${fieldName}" with ${rules.length} rules`);

    for (const rule of rules) {
      if (!rule.enabled) {
        this.logger.debug(`Skipping disabled rule: ${rule.rule.getStrategyName()}`);
        continue;
      }

      try {
        const result = rule.rule.validate(data, {
          ...context,
          fieldName,
        });

        if (!result.isValid) {
          errors.push(...result.errors);
        }

        if (result.warnings) {
          warnings.push(...result.warnings);
        }

        // Si hay errores críticos, podemos detener la validación
        if (errors.length > 0 && rule.priority >= 10) {
          this.logger.debug(`Stopping validation due to critical error in rule: ${rule.rule.getStrategyName()}`);
          break;
        }

      } catch (error) {
        this.logger.error(`Error in validation rule ${rule.rule.getStrategyName()}:`, error);
        errors.push(`Error en validación ${rule.rule.getStrategyName()}: ${error.message}`);
      }
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings,
    };
  }

  /**
   * Valida múltiples campos de un objeto
   */
  validateObject(
    data: Record<string, any>, 
    context?: ValidationContext
  ): ValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];
    let isValid = true;

    this.logger.debug(`Validating object with ${Object.keys(data).length} fields`);

    for (const [fieldName, fieldData] of Object.entries(data)) {
      const fieldResult = this.validateField(fieldName, fieldData, context);
      
      if (!fieldResult.isValid) {
        isValid = false;
        errors.push(...fieldResult.errors.map(error => `${fieldName}: ${error}`));
      }

      if (fieldResult.warnings) {
        warnings.push(...fieldResult.warnings.map(warning => `${fieldName}: ${warning}`));
      }
    }

    return {
      isValid,
      errors,
      warnings,
    };
  }

  /**
   * Habilita o deshabilita una regla de validación específica
   */
  setRuleEnabled(fieldName: string, strategyName: string, enabled: boolean): void {
    const rules = this.validationRules.get(fieldName);
    if (rules) {
      const rule = rules.find(r => r.rule.getStrategyName() === strategyName);
      if (rule) {
        rule.enabled = enabled;
        this.logger.debug(`Set rule ${strategyName} for field "${fieldName}" to ${enabled ? 'enabled' : 'disabled'}`);
      }
    }
  }

  /**
   * Obtiene todas las reglas registradas para un campo
   */
  getFieldRules(fieldName: string): ValidationRule[] {
    return this.validationRules.get(fieldName) || [];
  }

  /**
   * Limpia todas las reglas de validación
   */
  clearRules(): void {
    this.validationRules.clear();
    this.logger.debug('Cleared all validation rules');
  }
} 
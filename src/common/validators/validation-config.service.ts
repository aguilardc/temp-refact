import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ValidationOrchestratorService } from './validation-orchestrator.service';
import { RucValidationStrategy } from './strategies/ruc-validation.strategy';
import { InvoiceNumberValidationStrategy } from './strategies/invoice-number-validation.strategy';
import { DateValidationStrategy } from './strategies/date-validation.strategy';
import { PaymentValidationStrategy } from './strategies/payment-validation.strategy';

export interface ValidationConfig {
  rucValidation: {
    enabled: boolean;
    priority: number;
    allowProviderRucWarnings: boolean;
  };
  invoiceNumberValidation: {
    enabled: boolean;
    priority: number;
    strictFormat: boolean;
  };
  dateValidation: {
    enabled: boolean;
    priority: number;
    allowFutureDates: boolean;
  };
  paymentValidation: {
    enabled: boolean;
    priority: number;
    strictMode: boolean;
  };
}

@Injectable()
export class ValidationConfigService {
  private readonly logger = new Logger(ValidationConfigService.name);
  private config: ValidationConfig;

  constructor(
    private readonly configService: ConfigService,
    private readonly validationOrchestrator: ValidationOrchestratorService,
    private readonly rucValidationStrategy: RucValidationStrategy,
    private readonly invoiceNumberValidationStrategy: InvoiceNumberValidationStrategy,
    private readonly dateValidationStrategy: DateValidationStrategy,
    private readonly paymentValidationStrategy: PaymentValidationStrategy,
  ) {
    this.loadConfiguration();
    this.initializeValidationRules();
  }

  /**
   * Carga la configuración desde variables de entorno
   */
  private loadConfiguration(): void {
    this.config = {
      rucValidation: {
        enabled: this.configService.get<boolean>('VALIDATION_RUC_ENABLED', true),
        priority: this.configService.get<number>('VALIDATION_RUC_PRIORITY', 10),
        allowProviderRucWarnings: this.configService.get<boolean>('VALIDATION_RUC_ALLOW_WARNINGS', true),
      },
      invoiceNumberValidation: {
        enabled: this.configService.get<boolean>('VALIDATION_INVOICE_NUMBER_ENABLED', true),
        priority: this.configService.get<number>('VALIDATION_INVOICE_NUMBER_PRIORITY', 10),
        strictFormat: this.configService.get<boolean>('VALIDATION_INVOICE_NUMBER_STRICT', true),
      },
      dateValidation: {
        enabled: this.configService.get<boolean>('VALIDATION_DATE_ENABLED', true),
        priority: this.configService.get<number>('VALIDATION_DATE_PRIORITY', 5),
        allowFutureDates: this.configService.get<boolean>('VALIDATION_DATE_ALLOW_FUTURE', false),
      },
      paymentValidation: {
        enabled: this.configService.get<boolean>('VALIDATION_PAYMENT_ENABLED', true),
        priority: this.configService.get<number>('VALIDATION_PAYMENT_PRIORITY', 8),
        strictMode: this.configService.get<boolean>('VALIDATION_PAYMENT_STRICT', true),
      },
    };

    this.logger.debug('Validation configuration loaded:', this.config);
  }

  /**
   * Inicializa las reglas de validación basadas en la configuración
   */
  private initializeValidationRules(): void {
    this.logger.debug('Initializing validation rules based on configuration');

    // Configurar validación de RUC
    if (this.config.rucValidation.enabled) {
      this.validationOrchestrator.registerValidationRule(
        'ruc_supplier',
        this.rucValidationStrategy,
        this.config.rucValidation.priority,
        true
      );

      this.validationOrchestrator.registerValidationRule(
        'ruc',
        this.rucValidationStrategy,
        this.config.rucValidation.priority,
        true
      );

      this.validationOrchestrator.registerValidationRule(
        'providerRuc',
        this.rucValidationStrategy,
        this.config.rucValidation.priority,
        true
      );
    }

    // Configurar validación de número de factura
    if (this.config.invoiceNumberValidation.enabled) {
      this.validationOrchestrator.registerValidationRule(
        'number',
        this.invoiceNumberValidationStrategy,
        this.config.invoiceNumberValidation.priority,
        true
      );

      this.validationOrchestrator.registerValidationRule(
        'series',
        this.invoiceNumberValidationStrategy,
        this.config.invoiceNumberValidation.priority,
        true
      );
    }

    // Configurar validación de fechas
    if (this.config.dateValidation.enabled) {
      const dateFields = ['issuedAt', 'expirationDate', 'deliverDateAcq', 'aceptedDate', 'paymentDate'];
      dateFields.forEach(field => {
        this.validationOrchestrator.registerValidationRule(
          field,
          this.dateValidationStrategy,
          this.config.dateValidation.priority,
          true
        );
      });
    }

    // Configurar validación de pagos
    if (this.config.paymentValidation.enabled) {
      this.validationOrchestrator.registerValidationRule(
        'payment',
        this.paymentValidationStrategy,
        this.config.paymentValidation.priority,
        true
      );
    }

    this.logger.debug('Validation rules initialized successfully');
  }

  /**
   * Obtiene la configuración actual
   */
  getConfiguration(): ValidationConfig {
    return { ...this.config };
  }

  /**
   * Actualiza la configuración dinámicamente
   */
  updateConfiguration(newConfig: Partial<ValidationConfig>): void {
    this.config = { ...this.config, ...newConfig };
    this.logger.debug('Validation configuration updated:', this.config);
    
    // Reinicializar reglas con la nueva configuración
    this.validationOrchestrator.clearRules();
    this.initializeValidationRules();
  }

  /**
   * Habilita o deshabilita una validación específica
   */
  setValidationEnabled(validationType: keyof ValidationConfig, enabled: boolean): void {
    if (this.config[validationType]) {
      this.config[validationType].enabled = enabled;
      this.logger.debug(`Set ${validationType} validation to ${enabled ? 'enabled' : 'disabled'}`);
      
      // Reinicializar reglas
      this.validationOrchestrator.clearRules();
      this.initializeValidationRules();
    }
  }

  /**
   * Obtiene el estado de una validación específica
   */
  isValidationEnabled(validationType: keyof ValidationConfig): boolean {
    return this.config[validationType]?.enabled ?? false;
  }
} 
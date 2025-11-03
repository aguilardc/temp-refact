import { Module } from '@nestjs/common';
import { ValidationOrchestratorService } from './validation-orchestrator.service';
import { ValidationConfigService } from './validation-config.service';
import { RucValidationStrategy } from './strategies/ruc-validation.strategy';
import { InvoiceNumberValidationStrategy } from './strategies/invoice-number-validation.strategy';
import { DateValidationStrategy } from './strategies/date-validation.strategy';
import { PaymentValidationStrategy } from './strategies/payment-validation.strategy';

@Module({
  controllers: [],
  providers: [
    ValidationOrchestratorService,
    ValidationConfigService,
    RucValidationStrategy,
    InvoiceNumberValidationStrategy,
    DateValidationStrategy,
    PaymentValidationStrategy,
  ],
  exports: [
    ValidationOrchestratorService,
    ValidationConfigService,
    RucValidationStrategy,
    InvoiceNumberValidationStrategy,
    DateValidationStrategy,
    PaymentValidationStrategy,
  ],
})
export class ValidationModule {} 
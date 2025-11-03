import {Injectable, Logger} from '@nestjs/common';
import {Invoice} from '@/invoice/v2/entities/invoice.entity';
import {RUC} from '@/invoice/v2/entities/value-objects/ruc.vo';
import {Money} from '@/invoice/v2/entities/value-objects/money.vo';
import {InvoiceDate} from '@/invoice/v2/entities/value-objects/invoice-date.vo';

export interface ValidationResult {
    isValid: boolean;
    errors: string[];
}

@Injectable()
export class InvoiceBusinessValidatorService {
    private readonly logger = new Logger(InvoiceBusinessValidatorService.name);

    // Constantes de validación SUNAT
    private readonly IGV_RATE = 0.18; // 18% IGV
    private readonly TAX_TOLERANCE = 0.01; // Tolerancia de 1 centavo para redondeos
    private readonly MAX_INVOICE_AGE_YEARS = 2;

    /**
     * Valida una factura completa según todas las reglas de negocio SUNAT
     */
    validateInvoice(invoice: Invoice): ValidationResult {
        this.logger.debug(`Validating invoice: ${invoice.id}`);
        return this.validateSUNATBusinessRules(invoice);
    }

    /**
     * Valida que subtotal + tax = total
     */
    validateAmounts(subtotal: Money, tax: Money, total: Money): ValidationResult {
        const errors: string[] = [];

        // Validar que todas las monedas sean iguales
        if (subtotal.currency !== tax.currency || subtotal.currency !== total.currency) {
            errors.push('Todas las monedas deben ser iguales');
            return {isValid: false, errors};
        }

        // Calcular total esperado
        const expectedTotal = subtotal.add(tax);

        // Validar que el total coincida
        if (!expectedTotal.equals(total)) {
            errors.push('El total debe ser igual a subtotal + tax');
        }

        return {
            isValid: errors.length === 0,
            errors,
        };
    }

    /**
     * Valida que dueDate >= issuedAt y que las fechas sean razonables
     */
    validateDates(issuedAt: InvoiceDate, dueDate: InvoiceDate): ValidationResult {
        const errors: string[] = [];

        // Validar que la fecha de vencimiento sea >= a la de emisión
        if (dueDate.isBefore(issuedAt)) {
            errors.push('La fecha de vencimiento debe ser mayor o igual a la fecha de emisión');
        }

        // Validar que la fecha de emisión no sea futura
        const today = new Date();
        today.setHours(0, 0, 0, 0);

        if (issuedAt.toDate() > today) {
            errors.push('La fecha de emisión no puede ser futura');
        }

        // Validar que la fecha de emisión no sea muy antigua (máximo 2 años)
        const maxPastDate = new Date();
        maxPastDate.setFullYear(maxPastDate.getFullYear() - this.MAX_INVOICE_AGE_YEARS);
        maxPastDate.setHours(0, 0, 0, 0);

        if (issuedAt.toDate() < maxPastDate) {
            errors.push('La fecha de emisión no puede ser mayor a 2 años en el pasado');
        }

        return {
            isValid: errors.length === 0,
            errors,
        };
    }

    /**
     * Valida que la detracción sea <= total
     */
    validateDetraction(detraction: Money, total: Money): ValidationResult {
        const errors: string[] = [];

        // Validar que las monedas coincidan
        if (detraction.currency !== total.currency) {
            errors.push('La moneda de la detracción debe coincidir con el total');
            return {isValid: false, errors};
        }

        // Validar que la detracción no sea mayor al total
        if (detraction.isGreaterThan(total)) {
            errors.push('La detracción no puede ser mayor al total');
        }

        return {
            isValid: errors.length === 0,
            errors,
        };
    }

    /**
     * Valida que los RUCs del proveedor y cliente sean diferentes y válidos
     */
    validateRUCs(supplierRuc: RUC, clientRuc: RUC): ValidationResult {
        const errors: string[] = [];

        // Validar que no sean el mismo RUC
        if (supplierRuc.equals(clientRuc)) {
            errors.push('El RUC del proveedor y cliente no pueden ser iguales');
        }

        return {
            isValid: errors.length === 0,
            errors,
        };
    }

    /**
     * Valida todas las reglas de negocio SUNAT en una factura
     */
    validateSUNATBusinessRules(invoice: Invoice): ValidationResult {
        const allErrors: string[] = [];

        // 1. Validar RUCs
        const rucValidation = this.validateRUCs(
            invoice.supplierRuc,
            invoice.clientRuc
        );
        allErrors.push(...rucValidation.errors);

        // 2. Validar montos (subtotal + tax = total)
        const amountValidation = this.validateAmounts(
            invoice.subtotal,
            invoice.tax,
            invoice.total
        );
        allErrors.push(...amountValidation.errors);

        // 3. Validar cálculo de IGV (18%)
        const taxValidation = this.validateTaxCalculation(
            invoice.subtotal,
            invoice.tax
        );
        allErrors.push(...taxValidation.errors);

        // 4. Validar fechas
        if (invoice.dueDate) {
            const dateValidation = this.validateDates(
                invoice.issuedAt,
                invoice.dueDate
            );
            allErrors.push(...dateValidation.errors);
        }

        // 5. Validar detracción
        if (invoice.detraction) {
            const detractionValidation = this.validateDetraction(
                invoice.detraction,
                invoice.total
            );
            allErrors.push(...detractionValidation.errors);
        }

        const isValid = allErrors.length === 0;

        if (!isValid) {
            this.logger.warn(
                `Invoice ${invoice.id} validation failed: ${allErrors.join(', ')}`
            );
        }

        return {
            isValid,
            errors: allErrors,
        };
    }

    /**
     * Valida que el IGV sea exactamente el 18% del subtotal
     * Permite una pequeña tolerancia por redondeos
     */
    validateTaxCalculation(subtotal: Money, tax: Money): ValidationResult {
        const errors: string[] = [];

        // Validar monedas iguales
        if (subtotal.currency !== tax.currency) {
            errors.push('El subtotal y el IGV deben tener la misma moneda');
            return {isValid: false, errors};
        }

        // Calcular IGV esperado (18%)
        const subtotalAmount = subtotal.value;
        const expectedTax = subtotalAmount * this.IGV_RATE;
        const actualTax = tax.value;

        // Validar con tolerancia para redondeos
        const difference = Math.abs(expectedTax - actualTax);

        if (difference > this.TAX_TOLERANCE) {
            errors.push('El IGV debe ser 18% del subtotal');
            this.logger.warn(
                `Tax calculation error: expected ${expectedTax.toFixed(2)}, got ${actualTax.toFixed(2)}, difference: ${difference.toFixed(2)}`
            );
        }

        return {
            isValid: errors.length === 0,
            errors,
        };
    }

    /**
     * Valida reglas específicas de detracción según SUNAT
     * - La detracción aplica a ciertos servicios/bienes específicos
     * - El porcentaje puede variar (4%, 10%, 12%, etc.)
     * - Solo aplica cuando el monto supera ciertos umbrales
     */
    validateDetractionRules(
        detraction: Money,
        total: Money,
        detractionPercentage?: number
    ): ValidationResult {
        const errors: string[] = [];

        // Si no hay detracción, es válido
        if (detraction.value === 0) {
            return {isValid: true, errors: []};
        }

        // Validar que la detracción sea <= total
        const basicValidation = this.validateDetraction(detraction, total);
        if (!basicValidation.isValid) {
            return basicValidation;
        }

        // Si se especifica porcentaje, validar que sea correcto
        if (detractionPercentage !== undefined) {
            const expectedDetraction = total.value * (detractionPercentage / 100);
            const actualDetraction = detraction.value;
            const difference = Math.abs(expectedDetraction - actualDetraction);

            if (difference > this.TAX_TOLERANCE) {
                errors.push(
                    `La detracción debe ser el ${detractionPercentage}% del total`
                );
            }
        }

        return {
            isValid: errors.length === 0,
            errors,
        };
    }
}
import {Injectable, Logger} from '@nestjs/common';
import {Money} from '@/invoice/v2/entities/value-objects/money.vo';

/**
 * Servicio para calcular detracciones según reglas SUNAT
 *
 * Reglas de negocio:
 * - La detracción solo aplica cuando detractionName es "detraccion" (case-insensitive)
 * - La detracción se calcula como: total - amountPayment
 * - Si amountPayment >= total, la detracción es 0
 * - Si detractionName != "detraccion", la detracción es 0
 *
 * Contexto SUNAT:
 * El Sistema de Detracciones (SPOT) es un mecanismo administrativo que coadyuva
 * con la recaudación de determinados tributos y consiste básicamente en la detracción
 * (descuento) que efectúa el comprador de un bien o usuario de un servicio afecto
 * al sistema, de un porcentaje del importe a pagar por estas operaciones.
 */
@Injectable()
export class DetractionCalculatorService {
    private readonly logger = new Logger(DetractionCalculatorService.name);

    // Palabra clave que indica que la factura tiene detracción
    private readonly DETRACTION_KEYWORD = 'detraccion';

    /**
     * Calcula la detracción de una factura
     *
     * @param total - Monto total de la factura
     * @param amountPayment - Monto a pagar (después de detracción)
     * @param detractionName - Nombre/tipo de detracción (debe ser "detraccion")
     * @returns Monto de la detracción calculada
     *
     * @example
     * // Caso con detracción
     * const total = Money.create(1000, 'PEN');
     * const amountPayment = Money.create(880, 'PEN');
     * const detraction = calculateDetraction(total, amountPayment, 'detraccion');
     * // detraction.value = 120 (1000 - 880)
     *
     * @example
     * // Caso sin detracción
     * const detraction = calculateDetraction(total, amountPayment, 'otro');
     * // detraction.value = 0
     */
    calculateDetraction(
        total: Money,
        amountPayment: Money,
        detractionName?: string | null
    ): Money {
        this.logger.debug(
            `Calculating detraction - Total: ${total.value}, AmountPayment: ${amountPayment.value}, DetractionName: ${detractionName}`
        );

        // Si no hay detractionName o no es "detraccion", retornar 0
        if (!this.hasDetraction(detractionName)) {
            this.logger.debug('No detraction - detractionName is not "detraccion"');
            return Money.zero(total.currency);
        }

        // Validar que las monedas coincidan (Money.subtract lo validará)
        // Si amountPayment >= total, no hay detracción
        if (amountPayment.isGreaterThan(total) || amountPayment.equals(total)) {
            this.logger.debug('No detraction - amountPayment >= total');
            return Money.zero(total.currency);
        }

        // Calcular detracción: total - amountPayment
        const detraction = total.subtract(amountPayment);

        this.logger.debug(`Detraction calculated: ${detraction.value} ${detraction.currency}`);

        return detraction;
    }

    /**
     * Verifica si una factura tiene detracción basándose en el detractionName
     *
     * @param detractionName - Nombre/tipo de detracción
     * @returns true si detractionName es "detraccion" (case-insensitive)
     */
    hasDetraction(detractionName?: string | null): boolean {
        if (!detractionName) {
            return false;
        }

        return detractionName.toLowerCase().trim() === this.DETRACTION_KEYWORD;
    }

    /**
     * Calcula el porcentaje de detracción respecto al total
     *
     * @param detraction - Monto de la detracción
     * @param total - Monto total de la factura
     * @returns Porcentaje de detracción (0-100) redondeado a 2 decimales
     *
     * @example
     * const detraction = Money.create(120, 'PEN');
     * const total = Money.create(1000, 'PEN');
     * const percentage = calculateDetractionPercentage(detraction, total);
     * // percentage = 12.00 (12%)
     */
    calculateDetractionPercentage(detraction: Money, total: Money): number {
        // Validar que las monedas coincidan
        if (detraction.currency !== total.currency) {
            throw new Error(
                `Cannot operate on different currencies: ${detraction.currency} vs ${total.currency}`
            );
        }

        // Si el total es 0, retornar 0% para evitar división por cero
        if (total.isZero()) {
            return 0;
        }

        // Calcular porcentaje: (detraction / total) * 100
        const percentage = (detraction.value / total.value) * 100;

        // Redondear a 2 decimales
        return Math.round(percentage * 100) / 100;
    }

    /**
     * Calcula la detracción basada en un porcentaje del total
     * Útil para calcular detracciones con tasas fijas SUNAT (4%, 10%, 12%)
     *
     * @param total - Monto total de la factura
     * @param percentage - Porcentaje de detracción (0-100)
     * @returns Monto de la detracción
     *
     * @example
     * const total = Money.create(1000, 'PEN');
     * const detraction = calculateDetractionFromPercentage(total, 12);
     * // detraction.value = 120 (12% de 1000)
     */
    calculateDetractionFromPercentage(total: Money, percentage: number): Money {
        if (percentage < 0 || percentage > 100) {
            throw new Error('Percentage must be between 0 and 100');
        }

        if (total.isZero()) {
            return Money.zero(total.currency);
        }

        // Calcular monto: (total * percentage) / 100
        const detractionAmount = (total.value * percentage) / 100;

        return Money.create(detractionAmount, total.currency);
    }

    /**
     * Valida si una detracción calculada es correcta según los datos del XML
     *
     * @param calculatedDetraction - Detracción calculada
     * @param xmlDetraction - Detracción reportada en el XML
     * @param tolerance - Tolerancia aceptable en céntimos (default: 0.01)
     * @returns true si las detracciones coinciden dentro de la tolerancia
     */
    validateDetraction(
        calculatedDetraction: Money,
        xmlDetraction: Money,
        tolerance: number = 0.01
    ): boolean {
        // Validar que las monedas coincidan
        if (calculatedDetraction.currency !== xmlDetraction.currency) {
            this.logger.warn(
                `Currency mismatch in detraction validation: ${calculatedDetraction.currency} vs ${xmlDetraction.currency}`
            );
            return false;
        }

        // Calcular diferencia absoluta
        const difference = Math.abs(calculatedDetraction.value - xmlDetraction.value);

        const isValid = difference <= tolerance;

        if (!isValid) {
            this.logger.warn(
                `Detraction validation failed - Calculated: ${calculatedDetraction.value}, XML: ${xmlDetraction.value}, Difference: ${difference}`
            );
        }

        return isValid;
    }
}
/**
 * Value Object para número de factura
 * Formato esperado: SERIE-CORRELATIVO (ej: F001-00000123)
 *
 * Formatos comunes SUNAT:
 * - Factura: F###-########
 * - Boleta: B###-########
 * - Nota de Crédito: FN##-########
 * - Nota de Débito: FD##-########
 *
 * @immutable
 */
export class InvoiceNumber {
    private static readonly MAX_LENGTH = 50;
    private static readonly SEPARATOR = '-';

    private constructor(private readonly _value: string) {
        this.validate();
        Object.freeze(this);
    }

    /**
     * Crea una instancia de InvoiceNumber
     * @param value - Número de factura en formato SERIE-CORRELATIVO
     * @throws Error si el número de factura no cumple con las validaciones
     */
    static create(value: string): InvoiceNumber {
        return new InvoiceNumber(value);
    }

    /**
     * Valida el formato del número de factura
     * @throws Error con mensaje descriptivo si la validación falla
     */
    private validate(): void {
        this.validateNotEmpty();
        this.validateLength();
        this.validateFormat();
    }

    private validateNotEmpty(): void {
        if (!this._value || this._value.trim().length === 0) {
            throw new Error('Invoice number cannot be empty');
        }
    }

    private validateLength(): void {
        if (this._value.length > InvoiceNumber.MAX_LENGTH) {
            throw new Error('Invoice number cannot exceed 50 characters');
        }
    }

    private validateFormat(): void {
        // Debe contener al menos un guión separador
        const parts = this._value.split(InvoiceNumber.SEPARATOR);

        if (parts.length < 2) {
            throw new Error(
                'Invoice number must contain series and correlative (format: SERIE-CORRELATIVO)'
            );
        }

        const [series, ...correlativeParts] = parts;

        // Validar que la serie no esté vacía
        if (!series || series.trim().length === 0) {
            throw new Error('Invoice series cannot be empty');
        }

        // Validar que el correlativo no esté vacío
        const correlative = correlativeParts.join(InvoiceNumber.SEPARATOR);
        if (!correlative || correlative.trim().length === 0) {
            throw new Error('Invoice correlative cannot be empty');
        }
    }

    /**
     * Obtiene el valor completo del número de factura
     */
    get value(): string {
        return this._value;
    }

    /**
     * Extrae la serie del número de factura
     * Ejemplo: "F001-00000123" -> "F001"
     */
    get series(): string {
        return this._value.split(InvoiceNumber.SEPARATOR)[0];
    }

    /**
     * Extrae el correlativo del número de factura
     * Ejemplo: "F001-00000123" -> "00000123"
     * Nota: Si hay múltiples guiones, retorna todo después del primero
     */
    get correlative(): string {
        const parts = this._value.split(InvoiceNumber.SEPARATOR);
        return parts.slice(1).join(InvoiceNumber.SEPARATOR);
    }

    /**
     * Compara si dos números de factura son iguales
     * @param other - Otro InvoiceNumber a comparar
     */
    equals(other: InvoiceNumber): boolean {
        if (!other) {
            return false;
        }
        return this._value === other._value;
    }

    /**
     * Retorna la representación en string del número de factura
     */
    toString(): string {
        return this._value;
    }

    /**
     * Serializa el número de factura a JSON
     */
    toJSON(): string {
        return this._value;
    }
}
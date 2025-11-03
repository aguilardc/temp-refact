/**
 * Value Object para fechas de factura
 * Encapsula lógica de comparación y formato de fechas
 *
 * Características:
 * - Inmutable
 * - Validaciones de fecha
 * - Comparaciones type-safe
 * - Formatos ISO y YYYY-MM-DD
 *
 * @immutable
 */
export class InvoiceDate {
    private constructor(private readonly _date: Date) {
        this.validate();
        Object.freeze(this);
    }

    /**
     * Crea una instancia de InvoiceDate desde un Date
     * @param date - Objeto Date
     * @throws Error si la fecha es inválida
     */
    static create(date: Date): InvoiceDate {
        return new InvoiceDate(date);
    }

    /**
     * Crea una instancia de InvoiceDate desde un string ISO
     * @param isoString - String en formato ISO 8601
     * @throws Error si el string no es una fecha válida
     */
    static fromISOString(isoString: string): InvoiceDate {
        const date = new Date(isoString);

        if (isNaN(date.getTime())) {
            throw new Error('Invalid ISO string provided');
        }

        return new InvoiceDate(date);
    }

    /**
     * Valida que la fecha sea válida
     * @throws Error si la fecha es inválida
     */
    private validate(): void {
        if (!this._date) {
            throw new Error('Date cannot be null or undefined');
        }

        if (isNaN(this._date.getTime())) {
            throw new Error('Invalid date provided');
        }
    }

    /**
     * Verifica si esta fecha es anterior a otra
     * @param other - Otra fecha a comparar
     */
    isBefore(other: InvoiceDate): boolean {
        if (!other) {
            return false;
        }
        return this._date.getTime() < other._date.getTime();
    }

    /**
     * Verifica si esta fecha es posterior a otra
     * @param other - Otra fecha a comparar
     */
    isAfter(other: InvoiceDate): boolean {
        if (!other) {
            return false;
        }
        return this._date.getTime() > other._date.getTime();
    }

    /**
     * Verifica si dos fechas son iguales
     * @param other - Otra fecha a comparar
     */
    equals(other: InvoiceDate): boolean {
        if (!other) {
            return false;
        }
        return this._date.getTime() === other._date.getTime();
    }

    /**
     * Retorna la fecha en formato ISO 8601
     * Ejemplo: "2025-01-15T10:30:00.000Z"
     */
    toISOString(): string {
        return this._date.toISOString();
    }

    /**
     * Retorna solo la fecha en formato YYYY-MM-DD
     * Ejemplo: "2025-01-15"
     */
    toDateString(): string {
        return this._date.toISOString().split('T')[0];
    }

    /**
     * Retorna una copia del objeto Date
     * Se retorna una copia para mantener inmutabilidad
     */
    toDate(): Date {
        return new Date(this._date.getTime());
    }

    /**
     * Retorna la representación en string (formato ISO)
     */
    toString(): string {
        return this.toISOString();
    }

    /**
     * Serializa la fecha a JSON (formato ISO)
     */
    toJSON(): string {
        return this.toISOString();
    }
}
/**
 * Value Object para representar montos monetarios
 * Inmutable y con operaciones seguras
 *
 * Características:
 * - Máximo 2 decimales
 * - No permite valores negativos
 * - Soporta: PEN, USD, EUR
 * - Operaciones aritméticas type-safe
 *
 * @immutable
 */
export class Money {
    private static readonly SUPPORTED_CURRENCIES = ['PEN', 'USD', 'EUR'];
    private static readonly DECIMAL_PLACES = 2;
    private static readonly EPSILON = 0.01; // Tolerancia para comparaciones

    private constructor(
        private readonly _value: number,
        private readonly _currency: string,
    ) {
        this.validate();
        Object.freeze(this);
    }

    /**
     * Crea una instancia de Money
     * @param value - Valor numérico del monto
     * @param currency - Código de moneda (PEN, USD, EUR)
     * @throws Error si el valor o moneda no son válidos
     */
    static create(value: number, currency: string): Money {
        return new Money(value, currency.toUpperCase());
    }

    /**
     * Crea una instancia de Money con valor cero
     * @param currency - Código de moneda
     */
    static zero(currency: string): Money {
        return new Money(0, currency.toUpperCase());
    }

    /**
     * Valida el valor y moneda
     * @throws Error con mensaje descriptivo si la validación falla
     */
    private validate(): void {
        this.validateValue();
        this.validateCurrency();
        this.validateDecimals();
    }

    private validateValue(): void {
        if (typeof this._value !== 'number' || isNaN(this._value)) {
            throw new Error('Money value must be a valid number');
        }

        if (this._value < 0) {
            throw new Error('Money value cannot be negative');
        }
    }

    private validateCurrency(): void {
        if (!Money.SUPPORTED_CURRENCIES.includes(this._currency)) {
            throw new Error(
                `Currency ${this._currency} is not supported. Supported currencies: ${Money.SUPPORTED_CURRENCIES.join(', ')}`
            );
        }
    }

    private validateDecimals(): void {
        const decimals = (this._value.toString().split('.')[1] || '').length;
        if (decimals > Money.DECIMAL_PLACES) {
            throw new Error(`Money value cannot have more than ${Money.DECIMAL_PLACES} decimal places`);
        }
    }

    /**
     * Obtiene el valor redondeado a 2 decimales
     */
    get value(): number {
        return this.round(this._value);
    }

    /**
     * Obtiene el código de moneda
     */
    get currency(): string {
        return this._currency;
    }

    /**
     * Redondea un valor a 2 decimales
     */
    private round(value: number): number {
        return Math.round(value * 100) / 100;
    }

    /**
     * Suma dos montos
     * @param other - Otro monto a sumar
     * @throws Error si las monedas son diferentes
     */
    add(other: Money): Money {
        this.assertSameCurrency(other);
        return new Money(this.round(this._value + other._value), this._currency);
    }

    /**
     * Resta dos montos
     * @param other - Monto a restar
     * @throws Error si las monedas son diferentes o el resultado es negativo
     */
    subtract(other: Money): Money {
        this.assertSameCurrency(other);
        const result = this._value - other._value;

        if (result < 0) {
            throw new Error('Subtraction would result in negative amount');
        }

        return new Money(this.round(result), this._currency);
    }

    /**
     * Multiplica el monto por un factor
     * @param factor - Factor numérico
     * @throws Error si el factor es negativo
     */
    multiply(factor: number): Money {
        if (factor < 0) {
            throw new Error('Cannot multiply by negative factor');
        }
        return new Money(this.round(this._value * factor), this._currency);
    }

    /**
     * Compara si dos montos son iguales
     * Usa tolerancia de 1 centavo para comparación de decimales
     * @param other - Otro monto a comparar
     */
    equals(other: Money): boolean {
        if (!other) {
            return false;
        }

        return this._currency === other._currency &&
            Math.abs(this._value - other._value) < Money.EPSILON;
    }

    /**
     * Verifica si este monto es mayor que otro
     * @param other - Otro monto a comparar
     * @throws Error si las monedas son diferentes
     */
    isGreaterThan(other: Money): boolean {
        this.assertSameCurrency(other);
        return this._value > other._value;
    }

    /**
     * Verifica si este monto es menor que otro
     * @param other - Otro monto a comparar
     * @throws Error si las monedas son diferentes
     */
    isLessThan(other: Money): boolean {
        this.assertSameCurrency(other);
        return this._value < other._value;
    }

    /**
     * Verifica si el monto es cero
     */
    isZero(): boolean {
        return this._value === 0;
    }

    /**
     * Valida que dos montos tengan la misma moneda
     * @throws Error si las monedas son diferentes
     */
    private assertSameCurrency(other: Money): void {
        if (this._currency !== other._currency) {
            throw new Error(
                `Cannot operate on different currencies: ${this._currency} vs ${other._currency}`
            );
        }
    }

    /**
     * Retorna la representación en string del monto
     * Formato: "{MONEDA} {VALOR}"
     */
    toString(): string {
        return `${this._currency} ${this.value.toFixed(Money.DECIMAL_PLACES)}`;
    }

    /**
     * Serializa el monto a JSON
     */
    toJSON(): { value: number; currency: string } {
        return {
            value: this.value,
            currency: this._currency,
        };
    }
}
/**
 * Value Object para RUC (Registro Único de Contribuyentes)
 * Validaciones según estándares de SUNAT Perú
 *
 * Reglas de validación:
 * - Debe tener exactamente 11 dígitos
 * - Solo debe contener números
 * - Debe empezar con: 10, 15, 16, 17 o 20
 *
 * @immutable
 */
export class RUC {
    private static readonly VALID_PREFIXES = ['10', '15', '16', '17', '20'];
    private static readonly REQUIRED_LENGTH = 11;

    private constructor(private readonly _value: string) {
        this.validate();
        Object.freeze(this);
    }

    /**
     * Crea una instancia de RUC
     * @param value - Valor del RUC (11 dígitos)
     * @throws Error si el RUC no cumple con las validaciones
     */
    static create(value: string): RUC {
        return new RUC(value);
    }

    /**
     * Valida el formato y contenido del RUC
     * @throws Error con mensaje descriptivo si la validación falla
     */
    private validate(): void {
        this.validateNotEmpty();
        this.validateNumericOnly();
        this.validateLength();
        this.validatePrefix();
    }

    private validateNotEmpty(): void {
        if (!this._value || this._value.trim().length === 0) {
            throw new Error('RUC cannot be empty');
        }
    }

    private validateNumericOnly(): void {
        if (!/^\d+$/.test(this._value)) {
            throw new Error('RUC must contain only digits');
        }
    }

    private validateLength(): void {
        if (this._value.length !== RUC.REQUIRED_LENGTH) {
            throw new Error('RUC must have exactly 11 digits');
        }
    }

    private validatePrefix(): void {
        const prefix = this._value.substring(0, 2);

        if (!RUC.VALID_PREFIXES.includes(prefix)) {
            throw new Error('RUC must start with 10, 15, 16, 17, or 20');
        }
    }

    /**
     * Obtiene el valor del RUC
     */
    get value(): string {
        return this._value;
    }

    /**
     * Retorna el tipo de contribuyente basado en el prefijo del RUC
     *
     * Prefijos:
     * - 10: DNI
     * - 15: RUC - Otros
     * - 16: RUC - Registro de Entidades
     * - 17: RUC - Registro de Entidades
     * - 20: RUC - Persona Jurídica
     */
    get contributorType(): string {
        const prefix = this._value.substring(0, 2);

        const types: Record<string, string> = {
            '10': 'DNI',
            '15': 'RUC - Otros',
            '16': 'RUC - Registro de Entidades',
            '17': 'RUC - Registro de Entidades',
            '20': 'RUC - Persona Jurídica',
        };

        return types[prefix] || 'Unknown';
    }

    /**
     * Compara si dos RUCs son iguales
     * @param other - Otro RUC a comparar
     */
    equals(other: RUC): boolean {
        if (!other) {
            return false;
        }
        return this._value === other._value;
    }

    /**
     * Retorna la representación en string del RUC
     */
    toString(): string {
        return this._value;
    }

    /**
     * Formatea el RUC para visualización
     * Formato: XX-XXXXXXXX-X
     * Ejemplo: 20123456789 -> 20-12345678-9
     */
    toFormattedString(): string {
        if (this._value.length !== RUC.REQUIRED_LENGTH) {
            return this._value;
        }

        return `${this._value.substring(0, 2)}-${this._value.substring(2, 10)}-${this._value.substring(10)}`;
    }

    /**
     * Serializa el RUC a JSON
     */
    toJSON(): string {
        return this._value;
    }
}
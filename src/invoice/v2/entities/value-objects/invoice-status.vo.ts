/**
 * Value Object para el estado de una factura
 *
 * Estados posibles:
 * - PENDING: Factura registrada, pendiente de verificación
 * - VERIFIED: Factura verificada y enviada a Cavali exitosamente
 * - ERROR: Error en el procesamiento de la factura
 *
 * Transiciones válidas:
 * - PENDING → VERIFIED
 * - PENDING → ERROR
 * - ERROR → PENDING (reintento)
 *
 * @immutable
 */
export class InvoiceStatus {
    private static readonly VALID_STATES = ['PENDING', 'VERIFIED', 'ERROR'] as const;

    private constructor(
        private readonly _value: string,
        private readonly _errorReason?: string,
    ) {
        this.validate();
        Object.freeze(this);
    }

    /**
     * Crea un estado PENDING
     */
    static pending(): InvoiceStatus {
        return new InvoiceStatus('PENDING');
    }

    /**
     * Crea un estado VERIFIED
     */
    static verified(): InvoiceStatus {
        return new InvoiceStatus('VERIFIED');
    }

    /**
     * Crea un estado ERROR
     * @param reason - Razón del error (opcional)
     */
    static error(reason?: string): InvoiceStatus {
        return new InvoiceStatus('ERROR', reason);
    }

    /**
     * Valida que el estado sea válido
     * @throws Error si el estado no es válido
     */
    private validate(): void {
        if (!InvoiceStatus.VALID_STATES.includes(this._value as any)) {
            throw new Error(`Invalid state: ${this._value}`);
        }
    }

    /**
     * Obtiene el valor del estado
     */
    get value(): string {
        return this._value;
    }

    /**
     * Obtiene la razón del error (solo para estado ERROR)
     */
    get errorReason(): string | undefined {
        return this._errorReason;
    }

    /**
     * Verifica si el estado es PENDING
     */
    isPending(): boolean {
        return this._value === 'PENDING';
    }

    /**
     * Verifica si el estado es VERIFIED
     */
    isVerified(): boolean {
        return this._value === 'VERIFIED';
    }

    /**
     * Verifica si el estado es ERROR
     */
    isError(): boolean {
        return this._value === 'ERROR';
    }

    /**
     * Realiza una transición a un nuevo estado
     * @param targetState - Estado destino
     * @param errorReason - Razón del error (solo para transición a ERROR)
     * @throws Error si la transición no es válida
     * @returns Nueva instancia de InvoiceStatus
     */
    transitionTo(targetState: string, errorReason?: string): InvoiceStatus {
        // Validar que el estado destino sea válido
        if (!InvoiceStatus.VALID_STATES.includes(targetState as any)) {
            throw new Error(`Invalid target state: ${targetState}`);
        }

        // Validar transiciones permitidas
        if (!this.isTransitionValid(targetState)) {
            throw new Error(`Invalid state transition from ${this._value} to ${targetState}`);
        }

        // Crear nueva instancia con el estado destino
        switch (targetState) {
            case 'PENDING':
                return InvoiceStatus.pending();
            case 'VERIFIED':
                return InvoiceStatus.verified();
            case 'ERROR':
                return InvoiceStatus.error(errorReason);
            default:
                throw new Error(`Invalid target state: ${targetState}`);
        }
    }

    /**
     * Valida si una transición es válida
     * @param targetState - Estado destino
     */
    private isTransitionValid(targetState: string): boolean {
        const validTransitions: Record<string, string[]> = {
            'PENDING': ['VERIFIED', 'ERROR'],
            'VERIFIED': [], // No se puede transicionar desde VERIFIED
            'ERROR': ['PENDING'], // Solo se puede reintentar
        };

        return validTransitions[this._value]?.includes(targetState) ?? false;
    }

    /**
     * Compara si dos estados son iguales
     * Nota: Solo compara el valor del estado, no el mensaje de error
     * @param other - Otro estado a comparar
     */
    equals(other: InvoiceStatus): boolean {
        if (!other) {
            return false;
        }
        return this._value === other._value;
    }

    /**
     * Retorna la representación en string del estado
     */
    toString(): string {
        return this._value;
    }

    /**
     * Serializa el estado a JSON
     */
    toJSON(): { value: string; errorReason?: string } {
        return {
            value: this._value,
            errorReason: this._errorReason,
        };
    }
}
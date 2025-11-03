import { InvoiceNumber } from './value-objects/invoice-number.vo';
import { RUC } from './value-objects/ruc.vo';
import { Money } from './value-objects/money.vo';
import { InvoiceDate } from './value-objects/invoice-date.vo';
import { InvoiceStatus } from './value-objects/invoice-status.vo';

/**
 * Entidad Invoice del dominio
 * Representa una factura electrónica con toda su información y reglas de negocio
 *
 * Responsabilidades:
 * - Encapsular datos de la factura
 * - Validar reglas de negocio (montos, fechas)
 * - Gestionar transiciones de estado
 * - Generar identificador único
 */
export class Invoice {
    private constructor(
        private readonly _id: string,
        private readonly _number: InvoiceNumber,
        private readonly _supplierRuc: RUC,
        private readonly _clientRuc: RUC,
        private readonly _issuedAt: InvoiceDate,
        private readonly _subtotal: Money,
        private readonly _tax: Money,
        private readonly _total: Money,
        private _status: InvoiceStatus,
        private readonly _clientName: string,
        private readonly _dueDate?: InvoiceDate,
        private readonly _reference?: string,
        private readonly _detraction?: Money,
        private readonly _description?: string,
    ) {}

    /**
     * Crea una nueva instancia de Invoice
     * @param params - Parámetros de la factura
     * @throws Error si algún Value Object no se puede crear
     */
    static create(params: {
        id: string;
        number: string;
        supplierRuc: string;
        clientRuc: string;
        issuedAt: Date;
        subtotal: number;
        tax: number;
        total: number;
        currency: string;
        clientName: string;
        dueDate?: Date;
        reference?: string;
        detraction?: number;
        description?: string;
    }): Invoice {
        return new Invoice(
            params.id,
            InvoiceNumber.create(params.number),
            RUC.create(params.supplierRuc),
            RUC.create(params.clientRuc),
            InvoiceDate.create(params.issuedAt),
            Money.create(params.subtotal, params.currency),
            Money.create(params.tax, params.currency),
            Money.create(params.total, params.currency),
            InvoiceStatus.pending(),
            params.clientName,
            params.dueDate ? InvoiceDate.create(params.dueDate) : undefined,
            params.reference,
            params.detraction !== undefined ? Money.create(params.detraction, params.currency) : undefined,
            params.description,
        );
    }

    // ========== Getters ==========

    get id(): string {
        return this._id;
    }

    get number(): InvoiceNumber {
        return this._number;
    }

    get supplierRuc(): RUC {
        return this._supplierRuc;
    }

    get clientRuc(): RUC {
        return this._clientRuc;
    }

    get issuedAt(): InvoiceDate {
        return this._issuedAt;
    }

    get subtotal(): Money {
        return this._subtotal;
    }

    get tax(): Money {
        return this._tax;
    }

    get total(): Money {
        return this._total;
    }

    get status(): InvoiceStatus {
        return this._status;
    }

    get clientName(): string {
        return this._clientName;
    }

    get dueDate(): InvoiceDate | undefined {
        return this._dueDate;
    }

    get reference(): string | undefined {
        return this._reference;
    }

    get detraction(): Money | undefined {
        return this._detraction;
    }

    get description(): string | undefined {
        return this._description;
    }

    // ========== Métodos de negocio ==========

    /**
     * Valida todas las reglas de negocio de la factura
     * @throws Error si alguna validación falla
     */
    validate(): void {
        this.validateAmounts();
        this.validateDates();
    }

    /**
     * Valida que los montos sean consistentes
     * - subtotal + tax debe ser igual a total
     * - detracción no debe ser mayor que el total
     *
     * @throws Error si los montos no son válidos
     */
    private validateAmounts(): void {
        const calculatedTotal = this._subtotal.add(this._tax);

        if (!calculatedTotal.equals(this._total)) {
            throw new Error(
                `Invoice total mismatch: expected ${calculatedTotal.value}, got ${this._total.value}`
            );
        }

        if (this._detraction) {
            if (this._detraction.isGreaterThan(this._total)) {
                throw new Error(
                    'Detraction amount cannot be greater than total'
                );
            }
        }
    }

    /**
     * Valida que las fechas sean consistentes
     * - dueDate no debe ser anterior a issuedAt
     *
     * @throws Error si las fechas no son válidas
     */
    private validateDates(): void {
        if (this._dueDate && this._dueDate.isBefore(this._issuedAt)) {
            throw new Error('Due date cannot be before issue date');
        }
    }

    /**
     * Marca la factura como verificada
     * Transiciona el estado a VERIFIED
     */
    markAsVerified(): void {
        this._status = this._status.transitionTo('VERIFIED');
    }

    /**
     * Marca la factura como error
     * Transiciona el estado a ERROR
     * @param reason - Razón del error
     */
    markAsError(reason: string): void {
        this._status = this._status.transitionTo('ERROR', reason);
    }

    /**
     * Verifica si la factura está en estado PENDING
     */
    isPending(): boolean {
        return this._status.isPending();
    }

    /**
     * Verifica si la factura está en estado VERIFIED
     */
    isVerified(): boolean {
        return this._status.isVerified();
    }

    /**
     * Verifica si la factura está en estado ERROR
     */
    isError(): boolean {
        return this._status.isError();
    }

    /**
     * Genera un identificador único para la factura
     * Formato: {supplierRuc}-{invoiceNumber}-{issuedDate}
     * Ejemplo: 20123456789-F001-00000123-2025-01-15
     *
     * @returns ID único de la factura
     */
    generateUniqueId(): string {
        return `${this._supplierRuc.value}-${this._number.value}-${this._issuedAt.toDateString()}`;
    }

    /**
     * Serializa la factura a JSON
     */
    toJSON() {
        return {
            id: this._id,
            number: this._number.value,
            supplierRuc: this._supplierRuc.value,
            clientRuc: this._clientRuc.value,
            issuedAt: this._issuedAt.toISOString(),
            subtotal: this._subtotal.value,
            tax: this._tax.value,
            total: this._total.value,
            currency: this._total.currency,
            status: this._status.value,
            clientName: this._clientName,
            dueDate: this._dueDate?.toISOString(),
            reference: this._reference,
            detraction: this._detraction?.value,
            description: this._description,
        };
    }
}
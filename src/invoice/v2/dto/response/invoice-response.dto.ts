import { Expose } from 'class-transformer';

/**
 * DTO de respuesta para una factura individual
 * Representa los datos de una factura procesada
 */
export class InvoiceResponseDto {
    /**
     * ID único de la factura
     */
    @Expose()
    id: string;

    /**
     * Número de factura (SERIE-CORRELATIVO)
     */
    @Expose()
    number: string;

    /**
     * RUC del proveedor
     */
    @Expose()
    supplierRuc: string;

    /**
     * RUC del cliente
     */
    @Expose()
    clientRuc: string;

    /**
     * Nombre del cliente
     */
    @Expose()
    clientName: string;

    /**
     * Fecha de emisión (ISO 8601)
     */
    @Expose()
    issuedAt: string;

    /**
     * Subtotal de la factura
     */
    @Expose()
    subtotal: number;

    /**
     * Monto de impuestos (IGV)
     */
    @Expose()
    tax: number;

    /**
     * Monto total de la factura
     */
    @Expose()
    total: number;

    /**
     * Código de moneda (PEN, USD, EUR)
     */
    @Expose()
    currency: string;

    /**
     * Estado de la factura (PENDING, VERIFIED, ERROR)
     */
    @Expose()
    status: string;

    /**
     * Fecha de vencimiento (opcional)
     */
    @Expose()
    dueDate?: string;

    /**
     * Referencia externa (opcional)
     */
    @Expose()
    reference?: string;

    /**
     * Monto de detracción (opcional)
     */
    @Expose()
    detraction?: number;

    /**
     * Descripción adicional (opcional)
     */
    @Expose()
    description?: string;
}
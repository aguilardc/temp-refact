import {Expose, Type} from 'class-transformer';
import {InvoiceResponseDto} from './invoice-response.dto';

/**
 * DTO para el resultado de procesamiento de una factura individual
 */
export class InvoiceResultDto {
    /**
     * Correlation ID de la factura
     */
    @Expose()
    cid: string;

    /**
     * Número de factura (si está disponible)
     */
    @Expose()
    invoiceNumber?: string;

    /**
     * Estado del procesamiento: 'success' | 'error'
     */
    @Expose()
    status: 'success' | 'error';

    /**
     * Datos completos de la factura (solo si status = 'success')
     */
    @Expose()
    @Type(() => InvoiceResponseDto)
    invoice?: InvoiceResponseDto;

    /**
     * Mensaje de error (solo si status = 'error')
     */
    @Expose()
    error?: string;
}

/**
 * DTO de respuesta para el procesamiento de facturas
 * Puede contener múltiples resultados (éxitos y errores)
 */
export class ProcessInvoiceResponseDto {
    /**
     * Indica si el procesamiento general fue exitoso
     * true: todas las facturas se procesaron
     * false: al menos una factura falló
     */
    @Expose()
    success: boolean;

    /**
     * Mensaje general del procesamiento
     */
    @Expose()
    message: string;

    /**
     * Cantidad de facturas procesadas exitosamente
     */
    @Expose()
    processedCount: number;

    /**
     * Cantidad de facturas que fallaron
     */
    @Expose()
    failedCount: number;

    /**
     * Resultados individuales de cada factura
     */
    @Expose()
    @Type(() => InvoiceResultDto)
    results: InvoiceResultDto[];

    /**
     * Metadata adicional del procesamiento (opcional)
     */
    @Expose()
    metadata?: {
        processingTimeMs?: number;
        cavaliSent?: boolean;
        [key: string]: any;
    };
}
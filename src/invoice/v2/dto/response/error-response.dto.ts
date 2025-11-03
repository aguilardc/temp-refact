import {Expose, Type} from 'class-transformer';

/**
 * DTO para detalles de error de validación
 */
export class ValidationErrorDetail {
    /**
     * Campo que causó el error
     */
    @Expose()
    field: string;

    /**
     * Mensaje de error específico del campo
     */
    @Expose()
    message: string;
}

/**
 * DTO para información de error
 */
export class ErrorDetail {
    /**
     * Código de error estandarizado
     *
     * Códigos disponibles:
     * - VALIDATION_ERROR: Error en validación de datos de entrada
     * - XML_PARSE_ERROR: Error al parsear XML
     * - BUSINESS_RULE_ERROR: Violación de reglas de negocio
     * - CAVALI_ERROR: Error en integración con Cavali
     * - NOT_FOUND: Recurso no encontrado
     * - UNAUTHORIZED: No autorizado
     * - SERVER_ERROR: Error interno del servidor
     */
    @Expose()
    code: string;

    /**
     * Mensaje de error legible para humanos
     */
    @Expose()
    message: string;

    /**
     * Detalles adicionales del error (opcional)
     * Usado principalmente para errores de validación
     */
    @Expose()
    @Type(() => ValidationErrorDetail)
    details?: ValidationErrorDetail[];
}

/**
 * DTO de respuesta para errores
 * Estructura estandarizada para todos los errores de la API
 */
export class ErrorResponseDto {
    /**
     * Siempre false para respuestas de error
     */
    @Expose()
    success: boolean = false;

    /**
     * Información detallada del error
     */
    @Expose()
    @Type(() => ErrorDetail)
    error: ErrorDetail;

    /**
     * Timestamp del error (ISO 8601)
     */
    @Expose()
    timestamp?: string;

    /**
     * Path de la petición que causó el error
     */
    @Expose()
    path?: string;

    /**
     * ID de la petición para trazabilidad
     */
    @Expose()
    requestId?: string;
}
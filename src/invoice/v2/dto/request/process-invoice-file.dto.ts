import { IsString, IsNotEmpty, IsOptional, IsBoolean, MinLength, MaxLength } from 'class-validator';
import { Transform, Expose } from 'class-transformer';

/**
 * DTO para procesar archivos de facturas (multipart/form-data)
 *
 * Usado cuando se suben archivos XML directamente
 */
@Expose()
export class ProcessInvoiceFileDto {
    /**
     * ID del usuario que procesa las facturas
     */
    @IsString()
    @IsNotEmpty({ message: 'userId es requerido' })
    @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
    @Expose()
    userId: string;

    /**
     * Correlation ID para trazabilidad
     * Mínimo 3 caracteres, máximo 100
     */
    @IsString()
    @IsNotEmpty({ message: 'cid es requerido' })
    @MinLength(3, { message: 'cid debe tener al menos 3 caracteres' })
    @MaxLength(100, { message: 'cid no puede exceder 100 caracteres' })
    @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
    @Expose()
    cid: string;

    /**
     * Metadata adicional opcional
     */
    @IsOptional()
    @Expose()
    metadata?: Record<string, any>;

    /**
     * Si se debe omitir el envío a Cavali (para testing)
     * Default: false
     */
    @IsOptional()
    @IsBoolean()
    @Transform(({ value }) => {
        if (value === 'true' || value === true) return true;
        if (value === 'false' || value === false) return false;
        return false;
    })
    @Expose()
    skipCavaliSend?: boolean = false;
}
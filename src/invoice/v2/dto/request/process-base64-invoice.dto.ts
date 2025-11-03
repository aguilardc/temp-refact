import {
    IsString,
    IsNotEmpty,
    IsArray,
    ValidateNested,
    ArrayMinSize,
    ArrayMaxSize,
    Matches,
    Length
} from 'class-validator';
import { Type, Transform, Expose } from 'class-transformer';

/**
 * DTO para datos adicionales de la factura
 */
@Expose()
export class InvoiceDataDto {
    /**
     * Correlation ID único por factura
     */
    @IsString()
    @IsNotEmpty({ message: 'cid es requerido' })
    @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
    @Expose()
    cid: string;

    /**
     * RUC del proveedor (11 dígitos)
     */
    @IsString()
    @IsNotEmpty({ message: 'ruc es requerido' })
    @Matches(/^\d{11}$/, { message: 'ruc debe tener 11 dígitos numéricos' })
    @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
    @Expose()
    ruc: string;

    /**
     * Serie de la factura (ej: F001, B001)
     */
    @IsString()
    @IsNotEmpty({ message: 'serie es requerida' })
    @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
    @Expose()
    serie: string;

    /**
     * Número correlativo de la factura
     */
    @IsString()
    @IsNotEmpty({ message: 'number es requerido' })
    @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
    @Expose()
    number: string;

    /**
     * Código de ubigeo (6 dígitos)
     */
    @IsString()
    @IsNotEmpty({ message: 'ubigeo es requerido' })
    @Length(6, 6, { message: 'ubigeo debe tener exactamente 6 dígitos' })
    @Matches(/^\d{6}$/, { message: 'ubigeo debe ser numérico' })
    @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
    @Expose()
    ubigeo: string;
}

/**
 * DTO para cada item de factura en base64
 */
@Expose()
export class InvoiceBase64ItemDto {
    /**
     * Contenido XML de la factura en base64
     */
    @IsString()
    @IsNotEmpty({ message: 'base64 es requerido' })
    @Matches(/^[A-Za-z0-9+/=]+$/, { message: 'base64 debe tener formato válido' })
    @Expose()
    base64: string;

    /**
     * Datos adicionales de la factura
     */
    @ValidateNested()
    @Type(() => InvoiceDataDto)
    @Expose()
    data: InvoiceDataDto;
}

/**
 * DTO para procesar facturas en formato base64
 *
 * Usado cuando se envían XMLs codificados en base64 via JSON
 */
@Expose()
export class ProcessBase64InvoiceDto {
    /**
     * Array de facturas a procesar
     * Mínimo 1, máximo 100 facturas por request
     */
    @IsArray({ message: 'invoices debe ser un array' })
    @ArrayMinSize(1, { message: 'Debe proporcionar al menos 1 factura' })
    @ArrayMaxSize(100, { message: 'No se pueden procesar más de 100 facturas a la vez' })
    @ValidateNested({ each: true })
    @Type(() => InvoiceBase64ItemDto)
    @Expose()
    invoices: InvoiceBase64ItemDto[];
}
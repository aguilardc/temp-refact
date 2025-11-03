import { IsOptional, IsString, IsNumber, IsArray, ValidateNested, IsEnum, IsIn, Allow } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export enum InvoiceTypeEnum {
  COMMERCIAL_INVOICE = '01',
  PROFESSIONAL_RECEIPT = '02'
}

export enum ReverseTypeEnum {
  REVERSE_1 = '1',
  REVERSE_2 = '2'
}

export class SunatInvoiceDto {
  @ApiProperty({
    description: 'RUC del proveedor (10 a 11 dígitos)',
    example: 20100136741,
    minimum: 10000000000,
    maximum: 99999999999
  })
  @IsNumber()
  providerRuc: number;

  @ApiProperty({
    description: 'Serie de la factura (exactamente 4 caracteres)',
    example: 'QC02',
    minLength: 4,
    maxLength: 4
  })
  @IsString()
  series: string;

  @ApiProperty({
    description: 'Numeración correlativo de factura (1 a 99999999)',
    example: 202193,
    minimum: 1,
    maximum: 99999999
  })
  @IsNumber()
  numeration: number;

  @ApiProperty({
    description: 'Tipo de comprobante de pago',
    enum: InvoiceTypeEnum,
    example: InvoiceTypeEnum.COMMERCIAL_INVOICE
  })
  @IsEnum(InvoiceTypeEnum)
  invoiceType: InvoiceTypeEnum;

  @ApiProperty({
    description: 'Tipo de reverso',
    enum: ReverseTypeEnum,
    example: ReverseTypeEnum.REVERSE_2
  })
  @IsEnum(ReverseTypeEnum)
  reverseType: ReverseTypeEnum;

  @ApiPropertyOptional({
    description: 'Campo adicional uno (opcional) - solo enviar si tiene un valor real',
    example: 'miValorReal1'
  })
  @IsOptional()
  @Allow()
  additionalFieldOne?: any;

  @ApiPropertyOptional({
    description: 'Campo adicional dos (opcional) - solo enviar si tiene un valor real',
    example: 'miValorReal2'
  })
  @IsOptional()
  @Allow()
  additionalFieldTwo?: any;
}

export class SunatInvoiceDetailDto {
  @ApiProperty({
    description: 'Lista de facturas a consultar (máximo 1000)',
    type: [SunatInvoiceDto],
    maxItems: 1000
  })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SunatInvoiceDto)
  invoice: SunatInvoiceDto[];
}

export class GetSunatInvoiceDto {
  @ApiProperty({
    description: 'Detalle de facturas a consultar en SUNAT',
    type: SunatInvoiceDetailDto
  })
  @ValidateNested()
  @Type(() => SunatInvoiceDetailDto)
  invoiceDetail: SunatInvoiceDetailDto;
}

// DTOs de respuesta
export class SunatInvoiceResponseDataDto {
  @ApiProperty({
    description: 'Identificador del proceso',
    example: 4375010
  })
  idProceso: number;

  @ApiProperty({
    description: 'Código de resultado (0 = éxito)',
    example: 0
  })
  resultCode: number;

  @ApiProperty({
    description: 'Mensaje de respuesta',
    example: 'El proceso se inicio correctamente'
  })
  message: string;
}

export class GetSunatInvoiceResponseDto {
  @ApiProperty({
    description: 'Indica si la operación fue exitosa',
    example: true
  })
  success: boolean;

  @ApiProperty({
    description: 'Mensaje descriptivo del resultado',
    example: 'Consulta de facturas SUNAT enviada exitosamente'
  })
  message: string;

  @ApiProperty({
    description: 'Código de estado HTTP',
    example: 200
  })
  status: number;

  @ApiProperty({
    description: 'Datos de la respuesta de SUNAT',
    type: 'object',
    properties: {
      processNumber: { type: 'number', example: 20250114162834001, description: 'Número de proceso generado para seguimiento' },
      auditLogId: { type: 'string', example: '507f1f77bcf86cd799439011', description: 'ID del audit log para seguimiento' },
      invoiceCount: { type: 'number', example: 2, description: 'Número de facturas consultadas' },
      internalSuccess: { type: 'boolean', example: true, description: 'Indica si se envió correctamente a Cavali' },
      idProceso: { type: 'number', example: 4375010, description: 'ID del proceso en Cavali' }
    }
  })
  data: {
    processNumber?: number;
    auditLogId?: string;
    invoiceCount: number;
    internalSuccess: boolean;
    idProceso?: number;
  };
} 
import { IsOptional, IsString, IsNumber, IsArray, ValidateNested, IsEnum, Matches, Length } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export enum InvoiceTypeEnum {
  COMMERCIAL_INVOICE = '01',
  PROFESSIONAL_RECEIPT = '02'
}

export class StartACVInvoiceDto {
  @ApiProperty({
    description: 'Número de RUC del proveedor (11 dígitos)',
    example: 10000000001,
    minimum: 10000000000,
    maximum: 99999999999
  })
  @IsNumber()
  providerRuc: number;

  @ApiProperty({
    description: 'Número de Serie (exactamente 4 caracteres)',
    example: 'QC04',
    minLength: 4,
    maxLength: 4
  })
  @IsString()
  @Matches(/^.{4}$/, { message: 'La serie debe tener exactamente 4 caracteres' })
  series: string;

  @ApiProperty({
    description: 'Numeración de Factura (1 a 99999999)',
    example: 5436,
    minimum: 1,
    maximum: 99999999
  })
  @IsNumber()
  numeration: number;

  @ApiPropertyOptional({
    description: 'Número de Autorización (1-20 caracteres)',
    example: '12345649',
    minLength: 1,
    maxLength: 20
  })
  @IsOptional()
  @IsString()
  @Length(1, 20, { message: 'El número de autorización debe tener entre 1 y 20 caracteres' })
  authorizationNumber?: string;

  @ApiProperty({
    description: 'Tipo de Comprobante',
    enum: InvoiceTypeEnum,
    example: InvoiceTypeEnum.COMMERCIAL_INVOICE
  })
  @IsEnum(InvoiceTypeEnum)
  invoiceType: InvoiceTypeEnum;

  @ApiPropertyOptional({
    description: 'Campo adicional 1 (1-100 caracteres)',
    example: 'Información adicional 1',
    minLength: 1,
    maxLength: 100
  })
  @IsOptional()
  @IsString()
  @Length(1, 100, { message: 'El campo adicional 1 debe tener entre 1 y 100 caracteres' })
  additionalFieldOne?: string;

  @ApiPropertyOptional({
    description: 'Campo adicional 2 (1-100 caracteres)',
    example: 'Información adicional 2',
    minLength: 1,
    maxLength: 100
  })
  @IsOptional()
  @IsString()
  @Length(1, 100, { message: 'El campo adicional 2 debe tener entre 1 y 100 caracteres' })
  additionalFieldTwo?: string;
}

export class StartACVInvoiceDetailDto {
  @ApiProperty({
    description: 'Array de facturas (máximo 1000)',
    type: [StartACVInvoiceDto],
    maxItems: 1000
  })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => StartACVInvoiceDto)
  invoice: StartACVInvoiceDto[];
}

export class StartACVRequestDto {
  @ApiProperty({
    description: 'Array de CIDs de facturas procesadas previamente',
    type: [String],
    example: ['4b3a1125-c23f-4b02-9243-604fdbe780b7'],
    isArray: true
  })
  @IsArray()
  @IsString({ each: true, message: 'Cada CID debe ser una cadena de texto' })
  invoices: string[];
} 
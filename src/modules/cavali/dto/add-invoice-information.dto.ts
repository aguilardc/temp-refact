import { IsOptional, IsString, IsNumber, IsArray, ValidateNested, IsEnum, Matches, Allow, Length } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export enum InvoiceTypeEnum {
  COMMERCIAL_INVOICE = '01',
  PROFESSIONAL_RECEIPT = '02'
}

export class InvoiceCodeDto {
  @ApiProperty({
    description: 'RUC del proveedor (10 a 11 dígitos)',
    example: 10000000001,
    minimum: 10000000000,
    maximum: 99999999999
  })
  @IsNumber()
  providerRuc: number;

  @ApiProperty({
    description: 'Serie de la factura (exactamente 4 caracteres)',
    example: 'QC04',
    minLength: 4,
    maxLength: 4
  })
  @IsString()
  @Matches(/^.{4}$/, { message: 'La serie debe tener exactamente 4 caracteres' })
  series: string;

  @ApiProperty({
    description: 'Numeración correlativo de factura (1 a 99999999)',
    example: 5436,
    minimum: 1,
    maximum: 99999999
  })
  @IsNumber()
  numeration: number;

  @ApiPropertyOptional({
    description: 'Número de autorización de impresión del comprobante de pago (1-20 caracteres)',
    example: '12345649',
    minLength: 1,
    maxLength: 20
  })
  @IsOptional()
  @IsString()
  authorizationNumber?: string;

  @ApiProperty({
    description: 'Tipo de comprobante de pago',
    enum: InvoiceTypeEnum,
    example: InvoiceTypeEnum.COMMERCIAL_INVOICE
  })
  @IsEnum(InvoiceTypeEnum)
  invoiceType: InvoiceTypeEnum;
}

export class PaymentDto {
  @ApiProperty({
    description: 'Número de cuota',
    example: 1
  })
  @IsNumber()
  number: number;

  @ApiProperty({
    description: 'Monto neto de la cuota',
    example: 500.00
  })
  @IsNumber()
  netAmount: number;

  @ApiProperty({
    description: 'Fecha de pago de la cuota (DD/MM/YYYY)',
    example: '15/04/2021',
    pattern: '^\\d{2}/\\d{2}/\\d{4}$'
  })
  @IsString()
  @Matches(/^\d{2}\/\d{2}\/\d{4}$/, { message: 'La fecha de pago debe tener formato DD/MM/YYYY' })
  paymentDate: string;
}

export class PaymentDetailDto {
  @ApiProperty({
    description: 'Array de pagos (máximo 24)',
    type: [PaymentDto],
    maxItems: 24
  })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => PaymentDto)
  payment: PaymentDto[];
}

export class InvoiceInformationAdditionalDto {
  @ApiProperty({
    description: 'Información del código de factura',
    type: InvoiceCodeDto
  })
  @ValidateNested()
  @Type(() => InvoiceCodeDto)
  invoiceCode: InvoiceCodeDto;

  @ApiPropertyOptional({
    description: 'Fecha de vencimiento de la factura (DD/MM/YYYY)',
    example: '30/04/2021',
    pattern: '^\\d{2}/\\d{2}/\\d{4}$'
  })
  @IsOptional()
  @IsString()
  @Matches(/^\d{2}\/\d{2}\/\d{4}$/, { message: 'La fecha de vencimiento debe tener formato DD/MM/YYYY' })
  expirationDate?: string;

  @ApiPropertyOptional({
    description: 'Código del departamento del proveedor (2 caracteres)',
    example: '15',
    minLength: 2,
    maxLength: 2
  })
  @IsOptional()
  @IsString()
  @Matches(/^.{2}$/, { message: 'El departamento debe tener exactamente 2 caracteres' })
  department?: string;

  @ApiPropertyOptional({
    description: 'Código de la provincia del proveedor (2 caracteres)',
    example: '01',
    minLength: 2,
    maxLength: 2
  })
  @IsOptional()
  @IsString()
  @Matches(/^.{2}$/, { message: 'La provincia debe tener exactamente 2 caracteres' })
  province?: string;

  @ApiPropertyOptional({
    description: 'Código del distrito del proveedor (2 caracteres)',
    example: '01',
    minLength: 2,
    maxLength: 2
  })
  @IsOptional()
  @IsString()
  @Matches(/^.{2}$/, { message: 'El distrito debe tener exactamente 2 caracteres' })
  district?: string;

  @ApiPropertyOptional({
    description: 'Dirección del proveedor',
    example: 'DIRECCION CON SOLO TEXTO'
  })
  @IsOptional()
  @IsString()
  addressSupplier?: string;

  @ApiPropertyOptional({
    description: 'Código del departamento del comprador (2 caracteres)',
    example: '15',
    minLength: 2,
    maxLength: 2
  })
  @IsOptional()
  @IsString()
  @Matches(/^.{2}$/, { message: 'El departamento del comprador debe tener exactamente 2 caracteres' })
  acqDepartment?: string;

  @ApiPropertyOptional({
    description: 'Código de la provincia del comprador (2 caracteres)',
    example: '01',
    minLength: 2,
    maxLength: 2
  })
  @IsOptional()
  @IsString()
  @Matches(/^.{2}$/, { message: 'La provincia del comprador debe tener exactamente 2 caracteres' })
  acqProvince?: string;

  @ApiPropertyOptional({
    description: 'Código del distrito del comprador (2 caracteres)',
    example: '01',
    minLength: 2,
    maxLength: 2
  })
  @IsOptional()
  @IsString()
  @Matches(/^.{2}$/, { message: 'El distrito del comprador debe tener exactamente 2 caracteres' })
  acqDistrict?: string;

  @ApiPropertyOptional({
    description: 'Dirección del comprador',
    example: 'DIRECCION DEL COMPRADOR'
  })
  @IsOptional()
  @IsString()
  addressAcquirer?: string;

  @ApiPropertyOptional({
    description: 'Tipo de pago: 0 = Pago único, 1 = Pago en cuotas',
    enum: [0, 1],
    example: 0
  })
  @IsOptional()
  @IsNumber()
  typePayment?: number;

  @ApiPropertyOptional({
    description: 'Número de cuotas',
    example: 1
  })
  @IsOptional()
  @IsNumber()
  numberQuota?: number;

  @ApiPropertyOptional({
    description: 'Fecha de entrega al comprador de la factura (DD/MM/YYYY)',
    example: '13/04/2021',
    pattern: '^\\d{2}/\\d{2}/\\d{4}$'
  })
  @IsOptional()
  @IsString()
  @Matches(/^\d{2}\/\d{2}\/\d{4}$/, { message: 'La fecha de entrega debe tener formato DD/MM/YYYY' })
  deliverDateAcq?: string;

  @ApiPropertyOptional({
    description: 'Fecha de aceptación de la factura (DD/MM/YYYY)',
    example: '20/04/2021',
    pattern: '^\\d{2}/\\d{2}/\\d{4}$'
  })
  @IsOptional()
  @IsString()
  @Matches(/^\d{2}\/\d{2}\/\d{4}$/, { message: 'La fecha de aceptación debe tener formato DD/MM/YYYY' })
  aceptedDate?: string;

  @ApiPropertyOptional({
    description: 'Fecha de pago de la factura (DD/MM/YYYY)',
    example: '23/04/2021',
    pattern: '^\\d{2}/\\d{2}/\\d{4}$'
  })
  @IsOptional()
  @IsString()
  @Matches(/^\d{2}\/\d{2}\/\d{4}$/, { message: 'La fecha de pago debe tener formato DD/MM/YYYY' })
  paymentDate?: string;

  @ApiPropertyOptional({
    description: 'Monto neto de la factura',
    example: 1000.0000
  })
  @IsOptional()
  @IsNumber()
  netAmount?: number;

  @ApiPropertyOptional({
    description: 'Campo adicional uno (1-255 caracteres)',
    example: 'Información adicional 1',
    minLength: 1,
    maxLength: 255
  })
  @IsOptional()
  @IsString()
  @Length(1, 255, { message: 'El campo otherOne debe tener entre 1 y 255 caracteres' })
  otherOne?: string;

  @ApiPropertyOptional({
    description: 'Campo adicional dos (1-255 caracteres)',
    example: 'Información adicional 2',
    minLength: 1,
    maxLength: 255
  })
  @IsOptional()
  @IsString()
  @Length(1, 255, { message: 'El campo otherTwo debe tener entre 1 y 255 caracteres' })
  otherTwo?: string;

  @ApiPropertyOptional({
    description: 'Detalle de pagos',
    type: PaymentDetailDto
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => PaymentDetailDto)
  paymentDetail?: PaymentDetailDto;

  @ApiPropertyOptional({
    description: 'Cláusula de Prórroga (1-100 caracteres)',
    example: 'Campo adicional 1',
    minLength: 1,
    maxLength: 100
  })
  @IsOptional()
  @IsString()
  @Length(1, 100, { message: 'El campo additionalFieldOne debe tener entre 1 y 100 caracteres' })
  additionalFieldOne?: string;

  @ApiPropertyOptional({
    description: 'Campo adicional 2 (1-100 caracteres)',
    example: 'Campo adicional 2',
    minLength: 1,
    maxLength: 100
  })
  @IsOptional()
  @IsString()
  @Length(1, 100, { message: 'El campo additionalFieldTwo debe tener entre 1 y 100 caracteres' })
  additionalFieldTwo?: string;
}

export class InvoiceInformationAdditionalDetailDto {
  @ApiProperty({
    description: 'Lista de información adicional de facturas (máximo 100)',
    type: [InvoiceInformationAdditionalDto],
    maxItems: 100
  })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => InvoiceInformationAdditionalDto)
  invoiceInformationAdditional: InvoiceInformationAdditionalDto[];
}

export class AddInvoiceInformationDto {
  @ApiProperty({
    description: 'Detalle de información adicional de facturas',
    type: InvoiceInformationAdditionalDetailDto
  })
  @ValidateNested()
  @Type(() => InvoiceInformationAdditionalDetailDto)
  invoiceInformationAdditionalDetail: InvoiceInformationAdditionalDetailDto;
}

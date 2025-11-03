import { IsNotEmpty, IsString, IsNumber, IsArray, ValidateNested, IsOptional, Allow, ArrayMinSize } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

// Nueva estructura de entrada
export class InvoiceTransferItemDto {
  @ApiProperty({ 
    description: 'CID único de la factura', 
    example: '4b3a1125-c23f-4b02-9243-604fdbe780b8',
    format: 'uuid'
  })
  @IsNotEmpty()
  @IsString()
  cid: string;

  @ApiProperty({ 
    description: 'RUT del titular de la cuenta', 
    example: '9340861',
    type: 'string'
  })
  @IsNotEmpty()
  @IsString()
  rut: string;
}

export class TransferAccountantRequestDto {
  @ApiProperty({ 
    description: 'Array de facturas para transferir (mínimo 1)', 
    type: [InvoiceTransferItemDto],
    minItems: 1,
    maxItems: 1000
  })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => InvoiceTransferItemDto)
  invoices: InvoiceTransferItemDto[];
}

// Estructura que se envía a Cavali (mantenemos la original para compatibilidad interna)
export class AccountingTransferItemDto {
  @ApiProperty({ description: 'RUC del proveedor', example: 12345678901, minimum: 10000000000, maximum: 99999999999 })
  @IsNotEmpty()
  @IsNumber()
  providerRuc: number;

  @ApiProperty({ description: 'Serie de la factura (4 caracteres)', example: 'F001', minLength: 4, maxLength: 4 })
  @IsNotEmpty()
  @IsString()
  series: string;

  @ApiProperty({ description: 'Numeración de la factura', example: 123, minimum: 1, maximum: 999999999 })
  @IsNotEmpty()
  @IsNumber()
  numeration: number;

  @ApiProperty({ description: 'Número de autorización de impresión del comprobante de pago', required: false, minLength: 1, maxLength: 20 })
  @IsOptional()
  @IsString()
  authorizationNumber?: string;

  @ApiProperty({ description: 'Código de participante destino al que se hará la transferencia contable', example: 123456789, minimum: 1, maximum: 999999999 })
  @IsNotEmpty()
  @IsNumber()
  participantDestination: number;

  @ApiProperty({ description: 'Número de RUT', required: false, minimum: 1, maximum: 99999999999 })
  @IsOptional()
  @IsNumber()
  holderCode?: number;

  @ApiProperty({ 
    description: 'Tipo de comprobante', 
    example: '01', 
    enum: ['01', '02'], 
    minLength: 2, 
    maxLength: 2 
  })
  @IsNotEmpty()
  @IsString()
  invoiceType: string;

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

export class AccountingTransferDetailDto {
  @ApiProperty({ description: 'Items de transferencia contable (máximo 1000)', type: [AccountingTransferItemDto], maxItems: 1000 })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => AccountingTransferItemDto)
  accountingTransfer: AccountingTransferItemDto[];
}

// DTO interno para enviar a Cavali
export class CavaliTransferAccountantDto {
  @ApiProperty({ description: 'Detalle de transferencia contable', type: AccountingTransferDetailDto })
  @ValidateNested()
  @Type(() => AccountingTransferDetailDto)
  accountingTransferDetail: AccountingTransferDetailDto;
} 
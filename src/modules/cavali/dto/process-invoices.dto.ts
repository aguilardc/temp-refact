import { IsString, IsOptional, IsArray, ValidateNested, IsUUID, IsNumber, IsNumberString, ArrayMinSize } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsDateFormat } from '../../../common/decorators/is-date-format.decorator';

export class InvoiceDataDto {
  @ApiProperty({ description: 'UUID-V4 del cliente', example: '123e4567-e89b-12d3-a456-426614174000' })
  @IsUUID('4')
  cid: string;

  @ApiPropertyOptional({ description: 'RUC del proveedor', example: '86786878' })
  @IsOptional()
  @IsString()
  ruc?: string;

  @ApiPropertyOptional({ description: 'Serie de la factura', example: 'E-001' })
  @IsOptional()
  @IsString()
  serie?: string;

  @ApiPropertyOptional({ description: 'Número de la factura', example: '00191' })
  @IsOptional()
  @IsString()
  @IsNumberString()
  number?: string;

  @ApiPropertyOptional({ description: 'Código UBIGEO', example: '009202' })
  @IsOptional()
  @IsString()
  @IsNumberString()
  ubigeo?: string;

  @ApiPropertyOptional({ description: 'Direccion', example: 'Av Lima 1256' })
  @IsOptional()
  @IsString()
  address?: string;

  @ApiPropertyOptional({ description: 'Fecha de pago', example: '30/12/2025' })
  @IsOptional()
  @IsString()
  @IsDateFormat('DD/MM/YYYY', { message: 'La fecha debe estar en formato DD/MM/YYYY' })
  paydate?: string;

  @ApiPropertyOptional({ description: 'Monto neto pendiente de pago', example: 1500 })
  @IsOptional()
  @IsNumber()
  @Type(() => Number)
  netAmount?: number;
}

export class InvoiceWithBase64Dto {
  @ApiProperty({ description: 'Contenido XML en formato base64', example: 'wqeqwewqeq' })
  @IsString()
  base64: string;

  @ApiProperty({ description: 'Datos adicionales de la factura', type: InvoiceDataDto })
  @ValidateNested()
  @Type(() => InvoiceDataDto)
  data: InvoiceDataDto;
}

export class ProcessInvoicesRequestDto {
  @ApiProperty({ description: 'Array de facturas con base64 y datos', type: [InvoiceWithBase64Dto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => InvoiceWithBase64Dto)
  @ArrayMinSize(1)
  invoices: InvoiceWithBase64Dto[];
} 
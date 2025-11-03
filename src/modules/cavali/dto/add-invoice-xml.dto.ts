import { IsOptional, IsString, IsNumber, IsArray, ValidateNested, IsBase64, Allow } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class ProcessDetailDto {
  @ApiPropertyOptional({
    description: 'Número de proceso único (entre 1 y 999999999)',
    minimum: 1,
    maximum: 999999999,
    example: 123456789
  })
  @IsOptional()
  @IsNumber()
  processNumber?: number;
}

export class InvoiceXMLDto {
  @ApiProperty({
    description: 'Nombre del archivo XML',
    example: 'invoice_001.xml'
  })
  @IsString()
  name: string;

  @ApiProperty({
    description: 'Contenido XML en base64',
    example: 'PD94bWwgdmVyc2lvbj0iMS4wIj4KPHJvb3Q+CiAgPGludm9pY2U+CiAgICA8aWQ+SU5WLTIwMjUtMDAxPC9pZD4KICA8L2ludm9pY2U+Cjwvcm9vdD4='
  })
  @IsString()
  @IsBase64()
  fileXml: string;

  @ApiPropertyOptional({
    description: 'ID del audit log para seguimiento',
    example: '507f1f77bcf86cd799439011'
  })
  @IsOptional()
  @IsString()
  auditLogId?: string;

  @ApiPropertyOptional({
    description: 'Fecha de procesamiento en zona horaria de Lima',
    example: '2024-01-15T10:30:45.123-05:00'
  })
  @IsOptional()
  @IsString()
  auditDate?: string;
}

export class InvoiceXMLDetailDto {
  @ApiProperty({
    description: 'Array de archivos XML',
    type: [InvoiceXMLDto]
  })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => InvoiceXMLDto)
  invoiceXML: InvoiceXMLDto[];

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

export class AddInvoiceXMLDto {
  @ApiPropertyOptional({
    description: 'Detalles del proceso',
    type: ProcessDetailDto
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => ProcessDetailDto)
  processDetail?: ProcessDetailDto;

  @ApiProperty({
    description: 'Detalles de los archivos XML',
    type: InvoiceXMLDetailDto
  })
  @ValidateNested()
  @Type(() => InvoiceXMLDetailDto)
  invoiceXMLDetail: InvoiceXMLDetailDto;
} 
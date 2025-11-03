import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsArray, IsOptional, ValidateNested, IsString, IsNumber } from 'class-validator';
import { Type } from 'class-transformer';

export class ProcessInvoiceFileDto {
  @ApiProperty({
    description: 'Nombre del archivo XML',
    example: '20100055661-01-QC04-2021121.xml'
  })
  @IsString()
  fileName: string;

  @ApiProperty({
    description: 'Tamaño del archivo en bytes',
    example: 1024
  })
  @IsNumber()
  fileSize: number;

  @ApiProperty({
    description: 'Contenido del archivo en base64',
    example: 'PD94bWwgdmVyc2lvbj0iMS4wIj4K...'
  })
  @IsString()
  fileContent: string;
}

export class ProcessInvoiceResponseDto {
  @ApiProperty({
    description: 'Indica si la operación fue exitosa',
    example: true
  })
  success: boolean;

  @ApiProperty({
    description: 'Código de estado HTTP',
    example: 200
  })
  status: number;

  @ApiProperty({
    description: 'Mensaje descriptivo del resultado',
    example: 'Processed 2 files. 1 successful, 1 failed. Sent to Cavali successfully. Audit Log ID: 507f1f77bcf86cd799439011'
  })
  message: string;

  @ApiProperty({
    description: 'Datos de la respuesta (solo información de validación por seguridad)',
    type: 'object',
    properties: {
      validationSummary: { 
        type: 'object',
        description: 'Resumen de la validación de archivos',
        properties: {
          totalFiles: { type: 'number', example: 2 },
          validFiles: { type: 'number', example: 1 },
          invalidFiles: { type: 'number', example: 1 },
          errors: { type: 'array', items: { type: 'string' } },
          warnings: { type: 'array', items: { type: 'string' } }
        }
      },
      auditLogId: { type: 'string', example: '507f1f77bcf86cd799439011', description: 'ID del audit log para seguimiento' },
      processNumber: { type: 'number', example: 123456789, description: 'Número de proceso para Cavali' },
      cavaliSuccess: { type: 'boolean', example: true, description: 'Indica si se envió correctamente a Cavali' }
    }
  })
  data: {
    validationSummary: {
      totalFiles: number;
      validFiles: number;
      invalidFiles: number;
      errors: string[];
      warnings: string[];
    } | null;
    auditLogId: string;
    processNumber: number;
    cavaliSuccess: boolean;
  };
}

export class ProcessInvoiceRequestDto {
  @ApiPropertyOptional({
    description: 'Número de proceso para Cavali',
    example: 123456789
  })
  @IsOptional()
  @IsNumber()
  processNumber?: number;

  @ApiProperty({
    description: 'Lista de archivos a procesar',
    type: [ProcessInvoiceFileDto],
    isArray: true
  })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ProcessInvoiceFileDto)
  files: ProcessInvoiceFileDto[];
} 
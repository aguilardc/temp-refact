import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class BaseApiResponseDto {
  @ApiProperty({
    description: 'Indica si la operación fue exitosa',
    example: true
  })
  success: boolean;

  @ApiProperty({
    description: 'Mensaje descriptivo del resultado',
    example: 'Operación completada exitosamente'
  })
  message: string;

  @ApiProperty({
    description: 'Código de estado HTTP',
    example: 200
  })
  status: number;
}

export class InvoiceProcessingResponseDto extends BaseApiResponseDto {
  @ApiProperty({
    description: 'Datos del procesamiento de facturas',
    type: 'object',
    properties: {
      idProceso: { type: 'number', example: 4375010, description: 'ID del proceso en Cavali (0 si no existe)' },
      auditLogId: { type: 'string', example: '507f1f77bcf86cd799439011', description: 'ID del audit log para seguimiento' },
      validationSummary: {
        type: 'object',
        description: 'Resumen de la validación de archivos',
        properties: {
          totalFiles: { type: 'number', example: 2 },
          successfulFiles: { type: 'number', example: 1 },
          failedFiles: { type: 'number', example: 1 },
          validFiles: { type: 'number', example: 1 },
          invalidFiles: { type: 'number', example: 1 },
          validationErrors: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                fileName: { type: 'string' },
                error: { type: 'string' },
                field: { type: 'string' }
              }
            }
          }
        }
      },
      internalSuccess: { type: 'boolean', example: true, description: 'Indica si se envió correctamente a Cavali' }
    }
  })
  data: {
    idProceso?: number;
    auditLogId?: string;
    validationSummary: {
      totalFiles: number;
      successfulFiles: number;
      failedFiles: number;
      validFiles: number;
      invalidFiles: number;
      validationErrors: Array<{
        fileName: string;
        error: string;
        field?: string;
      }>;
    };
    internalSuccess: boolean;
  };
}

export class InvoiceAdditionalResponseDto extends BaseApiResponseDto {
  @ApiProperty({
    description: 'Datos de la respuesta de información adicional',
    type: 'object',
    properties: {
      processNumber: { type: 'number', example: 20250114162834001, description: 'Número de proceso generado para seguimiento' },
      auditLogId: { type: 'string', example: '507f1f77bcf86cd799439011', description: 'ID del audit log para seguimiento' },
      invoiceCount: { type: 'number', example: 2, description: 'Número de facturas procesadas' },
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

export class TransferAccountantResponseDto extends BaseApiResponseDto {
  @ApiProperty({
    description: 'Datos de la respuesta de transferencia contable',
    type: 'object',
    properties: {
      processNumber: { type: 'number', example: 20250114162834001, description: 'Número de proceso generado para seguimiento' },
      auditLogId: { type: 'string', example: '507f1f77bcf86cd799439011', description: 'ID del audit log para seguimiento' },
      transferCount: { type: 'number', example: 1, description: 'Número de transferencias procesadas' },
      internalSuccess: { type: 'boolean', example: true, description: 'Indica si se envió correctamente a Cavali' },
      idProceso: { type: 'number', example: 4375010, description: 'ID del proceso en Cavali' }
    }
  })
  data: {
    processNumber?: number;
    auditLogId?: string;
    transferCount: number;
    internalSuccess: boolean;
    idProceso?: number;
  };
} 
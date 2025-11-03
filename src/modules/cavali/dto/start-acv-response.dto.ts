import { ApiProperty } from '@nestjs/swagger';

export class StartACVResponseDto {
  @ApiProperty({
    description: 'Indica si la operación fue exitosa',
    example: true
  })
  success: boolean;

  @ApiProperty({
    description: 'Mensaje descriptivo del resultado',
    example: 'Proceso de anotación de cuenta iniciado exitosamente'
  })
  message: string;

  @ApiProperty({
    description: 'Código de estado HTTP',
    example: 200
  })
  status: number;

  @ApiProperty({
    description: 'Datos de la respuesta de anotación de cuenta',
    type: 'object',
    properties: {
      processNumber: { type: 'number', example: 20250114162834001, description: 'Número de proceso generado para seguimiento' },
      auditLogId: { type: 'string', example: '507f1f77bcf86cd799439011', description: 'ID del audit log para seguimiento' },
      invoiceCount: { type: 'number', example: 5, description: 'Número de facturas procesadas' },
      failedInvoices: { type: 'number', example: 2, description: 'Número de facturas que fallaron en el procesamiento' },
      internalSuccess: { type: 'boolean', example: true, description: 'Indica si se envió correctamente a Cavali' },
      idProceso: { type: 'number', example: 4376003, description: 'ID del proceso en Cavali' },
      errors: { 
        type: 'array', 
        items: {
          type: 'object',
          properties: {
            cid: { type: 'string', description: 'CID del registro con error' },
            message: { type: 'string', description: 'Mensaje de error específico' }
          }
        },
        description: 'Errores de validación encontrados durante el procesamiento',
        example: [
          {
            cid: '4b3a1125-c23f-4b02-9243-604fdbe780b1',
            message: 'El CID 4b3a1125-c23f-4b02-9243-604fdbe780b1 no existe en la base de datos'
          }
        ]
      }
    }
  })
  data: {
    processNumber?: number;
    auditLogId?: string;
    invoiceCount: number;
    failedInvoices: number;
    internalSuccess: boolean;
    idProceso?: number;
    errors?: Array<{cid: string, message: string}>;
  };
} 
import { ApiProperty } from '@nestjs/swagger';

export class ErrorResponseDto {
  @ApiProperty({
    description: 'Indica si la operación fue exitosa',
    example: false
  })
  success: boolean;

  @ApiProperty({
    description: 'Mensaje general del error',
    example: 'Error de validación en los datos de entrada'
  })
  message: string;

  @ApiProperty({
    description: 'Código de estado HTTP',
    example: 400
  })
  status: number;

  @ApiProperty({
    description: 'Datos de la respuesta',
    type: 'object',
    properties: {
      auditLogId: {
        type: 'string',
        description: 'ID del log de auditoría',
        example: '20250114162834001'
      },
      internalSuccess: {
        type: 'boolean',
        description: 'Indica si la operación interna fue exitosa',
        example: false
      },
      idProceso: {
        type: 'number',
        description: 'ID del proceso',
        example: 0
      },
      invoiceCount: {
        type: 'number',
        description: 'Número de facturas solicitadas',
        example: 2
      },
      errors: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            cid: {
              type: 'string',
              description: 'CID del registro con error'
            },
            message: {
              type: 'string',
              description: 'Mensaje de error específico'
            }
          }
        },
        description: 'Lista de errores específicos',
        example: [
          {
            cid: '4b3a1125-c23f-4b02-9243-604fdbe780b1',
            message: 'El CID 4b3a1125-c23f-4b02-9243-604fdbe780b1 no existe en la base de datos'
          },
          {
            cid: '4b3a1125-c23f-4b02-9243-604fdbe780b8',
            message: 'El CID 4b3a1125-c23f-4b02-9243-604fdbe780b8 no existe en la base de datos'
          }
        ]
      }
    }
  })
  data: {
    auditLogId: string;
    internalSuccess: boolean;
    idProceso: number;
    invoiceCount: number;
    errors: Array<{cid: string, message: string}>;
  };
} 
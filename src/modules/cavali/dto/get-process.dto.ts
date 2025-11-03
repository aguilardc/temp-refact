import { IsNumber, IsString, IsOptional, IsArray, ValidateNested, IsEnum } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export enum ProcessStateEnum {
  PENDING = '1',
  IN_PROCESS = '2',
  PROCESSED = '3',
  ERROR = '4'
}

export class GetProcessInvoiceDto {
  @ApiPropertyOptional({ description: 'RUC del proveedor de la Factura', example: 20601130077 })
  @IsOptional()
  @IsNumber()
  ruc?: number;

  @ApiPropertyOptional({ description: 'Número Serie de la Factura', example: 'E001' })
  @IsOptional()
  @IsString()
  serie?: string;

  @ApiPropertyOptional({ description: 'Numeración de la factura', example: 360 })
  @IsOptional()
  @IsNumber()
  numeration?: number;

  @ApiPropertyOptional({ description: 'Número de Autorización de la Factura', example: '' })
  @IsOptional()
  @IsString()
  authorizationNumber?: string;

  @ApiProperty({ description: 'Código del resultado del proceso', example: '3001' })
  @IsString()
  resultCode: string;

  @ApiProperty({ description: 'Mensaje del procesamiento de la Factura', example: 'Factura duplicada en estado registro sin información adicional.' })
  @IsString()
  message: string;
}

export class GetProcessInvoiceDetailDto {
  @ApiPropertyOptional({ description: 'Array de facturas del proceso', type: [GetProcessInvoiceDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => GetProcessInvoiceDto)
  Invoice?: GetProcessInvoiceDto[];
}

export class GetProcessDataDto {
  @ApiPropertyOptional({ description: 'Identificador del proceso', example: 4376039 })
  @IsOptional()
  @IsNumber()
  idProcess?: number;

  @ApiProperty({ description: 'Identificador del Servicio', example: '04002' })
  @IsString()
  idService: string;

  @ApiProperty({ description: 'Estado del Proceso', enum: ProcessStateEnum, example: ProcessStateEnum.PROCESSED })
  @IsEnum(ProcessStateEnum)
  state: ProcessStateEnum;

  @ApiProperty({ description: 'Fecha del Proceso', example: '21/07/2025 16:02:43' })
  @IsString()
  date: string;

  @ApiPropertyOptional({ description: 'Detalle de facturas del proceso', type: GetProcessInvoiceDetailDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => GetProcessInvoiceDetailDto)
  ProcessInvoiceDetail?: GetProcessInvoiceDetailDto;
}

export class ProcessFilterDto {
  @ApiProperty({ description: 'ID del proceso a consultar', example: 123456789 })
  @IsNumber()
  idProcess: number;
}

export class GetProcessRequestDto {
  @ApiProperty({ 
    description: 'Filtro para consultar el proceso',
    type: 'object',
    properties: {
      idProcess: { type: 'number', example: 123456789, description: 'ID del proceso a consultar' }
    }
  })
  @ValidateNested()
  @Type(() => ProcessFilterDto)
  ProcessFilter: ProcessFilterDto;
}

export class GetProcessResponseDto {
  @ApiProperty({ description: 'Indica si la operación fue exitosa', example: true })
  success: boolean;

  @ApiProperty({ description: 'Mensaje descriptivo del resultado', example: 'Proceso consultado exitosamente' })
  message: string;

  @ApiProperty({ description: 'Código de estado HTTP', example: 200 })
  status: number;

  @ApiProperty({
    description: 'Datos del proceso consultado',
    type: 'object',
    properties: {
      idProceso: { type: 'number', example: 4376039, description: 'ID del proceso en Cavali' },
      auditLogId: { type: 'string', example: '507f1f77bcf86cd799439011', description: 'ID del audit log para seguimiento' },
      processData: {
        type: 'object',
        properties: {
          idProcess: { type: 'number', example: 4376039 },
          idService: { type: 'string', example: '04002' },
          state: { type: 'string', example: '3' },
          date: { type: 'string', example: '21/07/2025 16:02:43' },
          ProcessInvoiceDetail: {
            type: 'object',
            properties: {
              Invoice: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    ruc: { type: 'number', example: 20601130077 },
                    serie: { type: 'string', example: 'E001' },
                    numeration: { type: 'number', example: 360 },
                    authorizationNumber: { type: 'string', example: '' },
                    resultCode: { type: 'string', example: '3001' },
                    message: { type: 'string', example: 'Factura duplicada en estado registro sin información adicional.' }
                  }
                }
              }
            }
          }
        }
      },
      internalSuccess: { type: 'boolean', example: true, description: 'Indica si se consultó correctamente en Cavali' }
    }
  })
  data: {
    idProceso?: number;
    auditLogId?: string;
    processData?: GetProcessDataDto;
    internalSuccess: boolean;
  };
} 
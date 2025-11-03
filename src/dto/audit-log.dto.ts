import { IsString, IsObject, IsOptional, IsNumber, IsEnum, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export enum AuditLevel {
  DEBUG = 'debug',
  INFO = 'info',
  WARN = 'warn',
  ERROR = 'error',
}

export enum RequestType {
  INVOICE_FILES = 'invoice-files',
  INVOICE_ADDITIONAL = 'invoice-additional',
  ADD_INVOICE_CONFORMITY = 'add-invoice-conformity',
  TRANSFER_ACCOUNTANT = 'transfer-accountant',
  GET_SUNAT_INVOICE = 'get-sunat-invoice',
  WEBHOOK = 'webhook',
  AUTH = 'auth',
  OTHER = 'other',
  START_ACV = 'start-acv',
  GET_PROCESS = 'get-process',
  REDEEM = 'redeem',
}

export class FinalResponseDto {
  @ApiProperty({ description: 'HTTP status code of final response' })
  @IsNumber()
  status: number;

  @ApiProperty({ description: 'Final response body sent to client' })
  @IsObject()
  body: any;

  @ApiPropertyOptional({ description: 'Final response headers sent to client' })
  @IsOptional()
  @IsObject()
  headers?: Record<string, any>;
}

export class ErrorDetailsDto {
  @ApiProperty({ description: 'Error name' })
  @IsString()
  name: string;

  @ApiProperty({ description: 'Error message' })
  @IsString()
  message: string;

  @ApiPropertyOptional({ description: 'Error stack trace' })
  @IsOptional()
  @IsString()
  stack?: string;

  @ApiPropertyOptional({ description: 'Error code' })
  @IsOptional()
  @IsString()
  code?: string;
}

export class CreateAuditLogDto {
  @ApiProperty({ description: 'User ID who made the request' })
  @IsString()
  userId: string;

  @ApiPropertyOptional({ description: 'Client ID for tracking purposes' })
  @IsOptional()
  @IsString()
  cid?: string;

  @ApiProperty({ description: 'API route called' })
  @IsString()
  route: string;

  @ApiProperty({ description: 'HTTP method used' })
  @IsString()
  method: string;

  @ApiProperty({ description: 'Client IP address' })
  @IsString()
  ip: string;

  @ApiProperty({ description: 'Type of request', enum: RequestType })
  @IsEnum(RequestType)
  requestType: RequestType;

  @ApiPropertyOptional({ description: 'Flag específico del proceso (ej: REGISTER_INVOICE, INVOICE_ADDITIONAL_INFO)' })
  @IsOptional()
  @IsString()
  processFlag?: string;

  @ApiProperty({ description: 'Client request headers (JSON stringified)' })
  @IsString()
  clientHeaders: string;

  @ApiProperty({ description: 'Client request body (JSON stringified)' })
  @IsString()
  clientBody: string;

  @ApiPropertyOptional({ description: 'External service URL called' })
  @IsOptional()
  @IsString()
  forwardedTo?: string;

  @ApiPropertyOptional({ description: 'Headers sent to external service (JSON stringified)' })
  @IsOptional()
  @IsString()
  externalRequestHeaders?: string;

  @ApiPropertyOptional({ description: 'Body sent to external service (JSON stringified)' })
  @IsOptional()
  @IsString()
  externalRequestBody?: string;

  @ApiPropertyOptional({ description: 'Response from external service (JSON stringified)' })
  @IsOptional()
  @IsString()
  externalResponse?: string;

  @ApiProperty({ description: 'Final response sent to client (JSON stringified)' })
  @IsString()
  finalResponse: string;

  @ApiProperty({ description: 'Log level', enum: AuditLevel })
  @IsEnum(AuditLevel)
  level: AuditLevel;

  @ApiProperty({ description: 'Log message' })
  @IsString()
  message: string;

  @ApiPropertyOptional({ description: 'Additional metadata (JSON stringified)' })
  @IsOptional()
  @IsString()
  metadata?: string;

  @ApiPropertyOptional({ description: 'Error details if any' })
  @IsOptional()
  @ValidateNested()
  @Type(() => ErrorDetailsDto)
  error?: ErrorDetailsDto;

  @ApiPropertyOptional({ description: 'Total request duration in milliseconds' })
  @IsOptional()
  @IsNumber()
  totalDuration?: number;

  @ApiPropertyOptional({ description: 'Formatted timestamp in Lima timezone for easy reading' })
  @IsOptional()
  @IsString()
  timestamp?: string;

  @ApiPropertyOptional({ description: 'Array of uploaded files with S3 keys for tracking' })
  @IsOptional()
  @IsObject()
  files?: Array<{
    originalName: string;
    s3Key?: string;
    s3Url?: string;
    size: number;
    uploadedAt: Date;
    validationStatus: 'valid' | 'invalid';
    validationErrors?: string[];
  }>;

  @ApiPropertyOptional({ description: 'ID del proceso devuelto por Cavali API' })
  @IsOptional()
  @IsNumber()
  cavaliIdProceso?: number;

  @ApiPropertyOptional({ description: 'ID del proceso principal (puede ser interno o de Cavali)' })
  @IsOptional()
  @IsNumber()
  idProceso?: number;

  @ApiPropertyOptional({ description: 'Código de resultado devuelto por Cavali API (0 = éxito)' })
  @IsOptional()
  @IsNumber()
  cavaliResultCode?: number;

  @ApiPropertyOptional({ description: 'Mensaje descriptivo devuelto por Cavali API' })
  @IsOptional()
  @IsString()
  cavaliMessage?: string;

  @ApiPropertyOptional({ description: 'Código de estado HTTP de la respuesta de Cavali API' })
  @IsOptional()
  @IsNumber()
  cavaliStatusCode?: number;

  @ApiPropertyOptional({ description: 'Cuerpo de la respuesta de Cavali API (JSON stringified)' })
  @IsOptional()
  @IsString()
  cavaliResponseBody?: string;

  @ApiPropertyOptional({ description: 'Headers de la respuesta de Cavali API (JSON stringified)' })
  @IsOptional()
  @IsString()
  cavaliResponseHeaders?: string;

  @ApiPropertyOptional({ description: 'Estado del proceso', enum: ['REGISTRADO', 'VERIFICADO', 'ERROR'] })
  @IsOptional()
  @IsEnum(['REGISTRADO', 'VERIFICADO', 'ERROR'])
  state?: string;
}

export class AuditLogQueryDto {
  @ApiPropertyOptional({ description: 'Filter by user ID' })
  @IsOptional()
  @IsString()
  userId?: string;

  @ApiPropertyOptional({ description: 'Filter by client ID' })
  @IsOptional()
  @IsString()
  cid?: string;

  @ApiPropertyOptional({ description: 'Filter by route' })
  @IsOptional()
  @IsString()
  route?: string;

  @ApiPropertyOptional({ description: 'Filter by HTTP method' })
  @IsOptional()
  @IsString()
  method?: string;

  @ApiPropertyOptional({ description: 'Filter by log level', enum: AuditLevel })
  @IsOptional()
  @IsEnum(AuditLevel)
  level?: AuditLevel;

  @ApiPropertyOptional({ description: 'Start date for filtering (ISO string)' })
  @IsOptional()
  @IsString()
  startDate?: string;

  @ApiPropertyOptional({ description: 'End date for filtering (ISO string)' })
  @IsOptional()
  @IsString()
  endDate?: string;

  @ApiPropertyOptional({ description: 'Page number for pagination', default: 1 })
  @IsOptional()
  @IsNumber()
  @Type(() => Number)
  page?: number = 1;

  @ApiPropertyOptional({ description: 'Number of items per page', default: 20 })
  @IsOptional()
  @IsNumber()
  @Type(() => Number)
  limit?: number = 20;

  @ApiPropertyOptional({ description: 'Sort field', default: 'createdAt' })
  @IsOptional()
  @IsString()
  sortBy?: string = 'createdAt';

  @ApiPropertyOptional({ description: 'Sort order', enum: ['asc', 'desc'], default: 'desc' })
  @IsOptional()
  @IsString()
  sortOrder?: 'asc' | 'desc' = 'desc';

  @ApiPropertyOptional({ description: 'Filter by Cavali process ID' })
  @IsOptional()
  @IsNumber()
  @Type(() => Number)
  cavaliIdProceso?: number;

  @ApiPropertyOptional({ description: 'Filter by main process ID' })
  @IsOptional()
  @IsNumber()
  @Type(() => Number)
  idProceso?: number;

  @ApiPropertyOptional({ description: 'Filter by Cavali result code' })
  @IsOptional()
  @IsNumber()
  @Type(() => Number)
  cavaliResultCode?: number;

  @ApiPropertyOptional({ description: 'Filter by process flag' })
  @IsOptional()
  @IsString()
  processFlag?: string;

  @ApiPropertyOptional({ description: 'Filter by Cavali status code' })
  @IsOptional()
  @IsNumber()
  @Type(() => Number)
  cavaliStatusCode?: number;
}

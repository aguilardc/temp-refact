import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AuditLogService } from '../../services/audit-log.service';
import { S3Service } from '../../services/s3.service';
import { VALIDATION_MESSAGES } from '../constants/validation.constants';
import { DateTimeHelper } from '../constants/datetime.constants';

import { 
  FileProcessingConfig, 
  FileProcessingError, 
  FileProcessingResult, 
  S3FileInfo, 
  FileProcessingResponse 
} from '../interfaces/file-processing.interface';

@Injectable()
export abstract class BaseFileProcessorService<T = any> {
  protected readonly logger: Logger;
  protected readonly config: FileProcessingConfig;
  protected readonly serviceName: string;

  constructor(
    protected readonly configService: ConfigService,
    protected readonly auditLogService: AuditLogService,
    protected readonly s3Service: S3Service,
    serviceName: string
  ) {
    this.logger = new Logger(serviceName);
    this.serviceName = serviceName;
    this.config = this.buildConfig();
  }

  protected abstract buildConfig(): FileProcessingConfig;

  async processFiles(
    files: Express.Multer.File[],
    userId: string,
    additionalMetadata?: Record<string, any>
  ): Promise<FileProcessingResponse<T>> {
    this.logger.log(`Procesando ${files.length} archivos para usuario ${userId}`);
    
    const validationErrors = this.validateFilesBatch(files);
    if (validationErrors.length > 0) {
      return this.createErrorResponse(files, validationErrors);
    }

    const results: FileProcessingResult<T>[] = [];
    const s3Files: S3FileInfo[] = [];
    let successfulFiles = 0;

    for (const file of files) {
      try {
        const result = await this.processSingleFile(file, userId, additionalMetadata);
        results.push(result);

        if (result.success) {
          successfulFiles++;
          
          if (result.s3Key && result.s3Url) {
            s3Files.push({
              originalName: file.originalname,
              s3Key: result.s3Key,
              s3Url: result.s3Url,
              size: file.size,
              uploadedAt: DateTimeHelper.now().toDate(),
              validationStatus: 'valid',
            });
          }
        } else {
          s3Files.push({
            originalName: file.originalname,
            s3Key: '',
            s3Url: '',
            size: file.size,
            uploadedAt: DateTimeHelper.now().toDate(),
            validationStatus: 'invalid',
            validationErrors: result.errors.map(e => e.message),
          });
        }
      } catch (error) {
        this.logger.error(`Error procesando archivo ${file.originalname}:`, error);
        
        const errorResult: FileProcessingResult<T> = {
          success: false,
          fileName: file.originalname,
          errors: [{
            code: 'PROCESSING_ERROR',
            message: error.message ?? 'Error de procesamiento desconocido',
            details: error,
          }],
        };
        
        results.push(errorResult);
        
        s3Files.push({
          originalName: file.originalname,
          s3Key: '',
          s3Url: '',
          size: file.size,
          uploadedAt: DateTimeHelper.now().toDate(),
          validationStatus: 'invalid',
          validationErrors: [error.message ?? 'Procesamiento falló'],
        });
      }
    }

    const response: FileProcessingResponse<T> = {
      success: successfulFiles > 0,
      status: successfulFiles > 0 ? 200 : 400,
      message: `Procesados ${files.length} archivos. ${successfulFiles} exitosos, ${files.length - successfulFiles} fallidos.`,
      data: {
        totalFiles: files.length,
        successfulFiles,
        failedFiles: files.length - successfulFiles,
        results,
        s3Files,
        processingMetadata: {
          userId,
          processedAt: DateTimeHelper.now().toISOString(),
          ...additionalMetadata,
        },
      },
    };

    this.logger.log(`Procesamiento de archivos completado: ${successfulFiles}/${files.length} exitosos`);
    return response;
  }

  protected async processSingleFile(
    file: Express.Multer.File,
    userId: string,
    additionalMetadata?: Record<string, any>
  ): Promise<FileProcessingResult<T>> {
    const result: FileProcessingResult<T> = {
      success: false,
      fileName: file.originalname,
      errors: [],
    };

    try {
      const formatErrors = this.validateFileFormat(file);
      if (formatErrors.length > 0) {
        result.errors.push(...formatErrors);
        return result;
      }

      const parsedData = await this.parseFile(file);
      if (!parsedData) {
        result.errors.push({
          code: 'PARSE_ERROR',
          message: 'Error al analizar contenido del archivo',
        });
        return result;
      }

      const transformedData = this.transformData(parsedData);
      const validationResult = await this.validateData(transformedData, file.originalname);
      
      if (validationResult.isValid) {
        const s3Result = await this.uploadToS3(file, userId, validationResult.validatedData);
        
        result.success = true;
        result.data = transformedData;
        result.validatedData = validationResult.validatedData;
        result.s3Key = s3Result.s3Key;
        result.s3Url = s3Result.url;
        result.metadata = { uploadedAt: DateTimeHelper.now().toISOString(), ...additionalMetadata };
      } else {
        result.errors.push(...validationResult.errors.map(error => ({
          code: 'VALIDATION_ERROR',
          message: error,
          field: 'validation',
        })));
        result.data = transformedData;
        result.validatedData = validationResult.validatedData;
      }

    } catch (error) {
      result.errors.push({
        code: 'PROCESSING_ERROR',
        message: error.message ?? 'Error de procesamiento inesperado',
        details: error,
      });
    }

    return result;
  }

  protected validateFilesBatch(files: Express.Multer.File[]): FileProcessingError[] {
    const errors: FileProcessingError[] = [];

    if (!files || files.length === 0) {
      errors.push({
        code: 'NO_FILES',
        message: VALIDATION_MESSAGES.REQUIRED,
      });
      return errors;
    }

    if (files.length > this.config.maxFiles) {
      errors.push({
        code: 'TOO_MANY_FILES',
        message: `${VALIDATION_MESSAGES.TOO_MANY_FILES}. Máximo: ${this.config.maxFiles}`,
      });
    }

    const totalSize = files.reduce((sum, file) => sum + file.size, 0);
    if (totalSize > this.config.maxTotalSize) {
      errors.push({
        code: 'TOTAL_SIZE_EXCEEDED',
        message: `Tamaño total de archivos excede el límite. Máximo: ${(this.config.maxTotalSize / (1024 * 1024)).toFixed(2)}MB`,
      });
    }

    return errors;
  }

  protected validateFileFormat(file: Express.Multer.File): FileProcessingError[] {
    const errors: FileProcessingError[] = [];

    if (!file.originalname) {
      errors.push({
        code: 'INVALID_FILENAME',
        message: 'Nombre de archivo es requerido',
      });
    }

    if (file.size > this.config.maxFileSize) {
      errors.push({
        code: 'FILE_TOO_LARGE',
        message: `${VALIDATION_MESSAGES.FILE_TOO_LARGE}. Máximo: ${(this.config.maxFileSize / (1024 * 1024)).toFixed(2)}MB`,
      });
    }

    if (!this.config.allowedMimeTypes.includes(file.mimetype)) {
      errors.push({
        code: 'UNSUPPORTED_FILE_TYPE',
        message: `${VALIDATION_MESSAGES.UNSUPPORTED_FILE_TYPE}. Permitidos: ${this.config.allowedMimeTypes.join(', ')}`,
      });
    }

    return errors;
  }

  protected async uploadToS3(
    file: Express.Multer.File,
    userId: string,
    validatedData: any
  ): Promise<{ s3Key: string; url: string; size: number }> {
    return await this.s3Service.uploadXmlFile(
      file.buffer,
      file.originalname,
      userId,
      validatedData?.ruc_supplier ?? 'unknown'
    );
  }

  private createErrorResponse(
    files: Express.Multer.File[],
    errors: FileProcessingError[]
  ): FileProcessingResponse<T> {
    return {
      success: false,
      status: 400,
      message: `Errores de validación en lote de archivos: ${errors.map(e => e.message).join(', ')}`,
      data: {
        totalFiles: files.length,
        successfulFiles: 0,
        failedFiles: files.length,
        results: [],
        s3Files: [],
        processingMetadata: {
          errors: errors.map(e => e.message),
          rejectedAt: DateTimeHelper.now().toISOString(),
        },
      },
    };
  }

  abstract parseFile(file: Express.Multer.File): Promise<any>;
  abstract transformData(data: any): T;
  abstract validateData(data: T, fileName: string): Promise<{
    isValid: boolean;
    validatedData: any;
    errors: string[];
  }>;
} 
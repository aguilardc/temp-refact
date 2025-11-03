import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as xml2js from 'xml2js';
import { 
  InvoiceMapper, 
  InvoiceProcessingResult, 
  InvoiceError, 
  InvoiceConfiguration,
  InvoiceProcessingResponse 
} from '../../../interfaces/invoice.interface';
import { AuditLogService } from '../../../services/audit-log.service';
import { S3Service } from '../../../services/s3.service';
import { InvoiceValidatorService } from '../../../services/invoice-validator.service';
import { InvoiceProcessingService } from '../../../services/invoice-processing.service';
import { AuditLevel, RequestType } from '../../../dto/audit-log.dto';
import { CavaliService } from '../cavali.service';
import { CavaliInvoiceDetail } from '../interfaces/cavali-response.interface';
import { 
  CAVALI_INVOICE, 
  CAVALI_ENV_VARS, 
  CAVALI_DEFAULT_URLS,
  CAVALI_ENDPOINTS
} from '../constants';
import { INVOICE_FILE_CONFIG } from '../constants/invoice.constants';
import { CONTENT_TYPES, HTTP_HEADERS } from '../../../common/constants/http.constants';
import { DateTimeHelper, DATE_FORMATS } from '../../../common/constants/datetime.constants';
import { PROCESS_FLAGS } from '../../../common/constants/process-flags.constants';
import { CavaliResponseHelper } from '../utils/cavali-response-helper.util';
import { ProcessInvoicesRequestDto } from '../dto/process-invoices.dto';
import { ProcessedInvoiceData } from '../interfaces/process-invoices.interface';
import { ProcessInvoicesValidatorService } from './process-invoices-validator.service';
import { createHash } from 'crypto';

@Injectable()
export class InvoiceService {
  private readonly logger = new Logger(InvoiceService.name);
  private readonly config: InvoiceConfiguration;
  private readonly cavaliBaseUrl: string;
  private readonly cavaliApiKey: string;

  constructor(
    private readonly configService: ConfigService,
    private readonly invoiceValidator: InvoiceValidatorService,
    private readonly s3Service: S3Service,
    private readonly auditLogService: AuditLogService,
    private readonly invoiceProcessingService: InvoiceProcessingService,
    private readonly cavaliService: CavaliService,
    private readonly processInvoicesValidator: ProcessInvoicesValidatorService,
  ) {
    this.cavaliBaseUrl = this.configService.get<string>(CAVALI_ENV_VARS.BASE_URL, CAVALI_DEFAULT_URLS.QAE);
    this.cavaliApiKey = this.configService.get<string>(CAVALI_ENV_VARS.API_KEY, '');
    this.config = {
      maxFileSize: INVOICE_FILE_CONFIG.MAX_FILE_SIZE, // 5MB - Configurado desde constantes
      maxFiles: INVOICE_FILE_CONFIG.MAX_FILES,
      allowedExtensions: [...INVOICE_FILE_CONFIG.ALLOWED_EXTENSIONS], // Spread para mutable array
      mappers: this.getDefaultMappers(),
      businessRules: {},
    };
  }

  // Helper method para crear headers dinámicamente (enmascarados para audit logs)
  private createMaskedHeaders(): Record<string, string> {
    return {
      [HTTP_HEADERS.X_API_KEY]: this.cavaliApiKey ? 'masked' : 'not_configured',
      [HTTP_HEADERS.AUTHORIZATION]: 'Bearer ***',
      [HTTP_HEADERS.CONTENT_TYPE]: CONTENT_TYPES.JSON
    };
  }

  private createResponseHeaders(): Record<string, string> {
    return {
      'content-type': CONTENT_TYPES.JSON
    };
  }

  // Método para obtener accessToken de Cavali
  // Se ejecuta por cada request para garantizar token válido (no hay cache de tokens)
  private async getCavaliAccessToken(): Promise<string | null> {
    try {
      this.logger.debug('Obteniendo accessToken fresco de Cavali...');
      const response = await this.cavaliService.login();
      
      if (response?.success && response.data?.access_token) {
        this.logger.debug('AccessToken obtenido exitosamente');
        return response.data.access_token;
      } else {
        this.logger.warn('No se pudo obtener accessToken de Cavali');
        return null;
      }
    } catch (error) {
      this.logger.error('Error obteniendo accessToken de Cavali:', error);
      return null;
    }
  }

  // Método para consultar información SUNAT desde Cavali
  // MÉTODO ELIMINADO: querySunatInvoiceFromCavali ya no es necesario
  // Se mantuvo solo el procesamiento local y envío de XML a Cavali

  // Método para validar el tamaño total de archivos cargados
  private validateTotalFileSize(files: Express.Multer.File[]): InvoiceError[] {
    const errors: InvoiceError[] = [];
    
    if (!files || files.length === 0) {
      return errors;
    }

    const totalSize = files.reduce((sum, file) => sum + (file.size || 0), 0);
    const maxTotalSize = INVOICE_FILE_CONFIG.MAX_TOTAL_SIZE;
    
    if (totalSize > maxTotalSize) {
      const totalSizeMB = (totalSize / (1024 * 1024)).toFixed(2);
      const maxTotalSizeMB = (maxTotalSize / (1024 * 1024)).toFixed(2);
      errors.push({
        code: 'TOTAL_SIZE_EXCEEDED',
        message: `El tamaño total de archivos excede el máximo permitido (${maxTotalSizeMB}MB), recibido: ${totalSizeMB}MB`,
        line: 0,
        field: 'total_size',
      });
    }

    return errors;
  }

  async processInvoiceFilesWithAuditAndS3(
    files: Express.Multer.File[],
    userId: string,
    route: string,
    method: string,
    ip: string,
    clientHeaders: Record<string, any>,
    clientBody: Record<string, any>,
    cid: string
  ): Promise<InvoiceProcessingResponse> {
    const auditBuilder = this.auditLogService
      .createLogBuilder()
      .setUser(userId)
      .setRequest(route, method, ip)
      .setRequestType(RequestType.INVOICE_FILES)
      .setProcessFlag(PROCESS_FLAGS.REGISTER_INVOICE)
      .setClientData(clientHeaders, { ...clientBody, cid })
      .setCid(cid);

    const processNumber = DateTimeHelper.generateProcessNumber();
    this.logger.log(`Starting invoice processing with process number: ${processNumber}`);

    const totalSizeErrors = this.validateTotalFileSize(files);
    if (totalSizeErrors.length > 0) {
      this.logger.warn(`Total file size validation failed for user ${userId}: ${totalSizeErrors[0].message}`);
      
      const errorResponse = {
        success: false,
        status: 413,
        message: totalSizeErrors[0].message,
        data: {
          successfulFiles: 0,
          failedFiles: files.length,
          totalFiles: files.length,
          results: files.map(file => ({
            fileName: file.originalname,
            success: false,
            errors: totalSizeErrors,
          })),
          s3Files: [],
          extractedData: [],
          validationSummary: {
            validFiles: 0,
            invalidFiles: files.length,
            validationErrors: files.map(f => ({
              fileName: f.originalname,
              error: totalSizeErrors[0].message,
              field: 'total_size',
            })),
          },
          sunatInvoiceData: null,
        },
      };

      try {
        const defaultCavaliFields = {
          idProceso: 0,
          resultCode: -1,
          message: 'No processed due to file size limit exceeded',
          statusCode: 413,
        };

        auditBuilder
          .setFinalResponse(errorResponse.status, errorResponse)
          .setLevel(AuditLevel.WARN)
          .setMessage('File processing rejected: total size exceeds limit')
          .setCavaliResponse(defaultCavaliFields.idProceso, defaultCavaliFields.resultCode, defaultCavaliFields.message, defaultCavaliFields.statusCode)
          .setMetadata({
            filesProcessed: files.length,
            totalSizeBytes: files.reduce((sum, f) => sum + f.size, 0),
            totalSizeMB: (files.reduce((sum, f) => sum + f.size, 0) / (1024 * 1024)).toFixed(2),
            maxAllowedSizeMB: (INVOICE_FILE_CONFIG.MAX_TOTAL_SIZE / (1024 * 1024)).toFixed(2),
          });

        await auditBuilder.save();
      } catch (auditError) {
        this.logger.error('Failed to save size validation audit log:', auditError);
      }

      return errorResponse;
    }

    const processedFiles: Array<{
      originalName: string;
      s3Key?: string;
      s3Url?: string;
      size: number;
      uploadedAt: Date;
      validationStatus: 'valid' | 'invalid';
      validationErrors?: string[];
    }> = [];

    try {
      this.logger.log(`Processing ${files.length} invoice files with validation and S3 upload for user ${userId}`);
      
      let successfulFiles = 0;
      let failedFiles = 0;
      const results: InvoiceProcessingResult[] = [];

      for (const file of files) {
        try {
          this.logger.debug(`Processing file: ${file.originalname}`);
          const processingResult = await this.processSingleFile(file);
          
          if (!processingResult.success) {
            processedFiles.push({
              originalName: file.originalname,
              s3Key: '',
              s3Url: '',
              size: file.size,
              uploadedAt: DateTimeHelper.now().toDate(),
              validationStatus: 'invalid',
              validationErrors: processingResult.errors?.map(e => e.message) || ['Processing failed'],
            });

            results.push({
              fileName: file.originalname,
              success: false,
              errors: processingResult.errors || [{
                code: 'PROCESSING_ERROR',
                message: 'No se pudo procesar el archivo XML',
              }],
              xmlMappedData: processingResult.data,
            });

            failedFiles++;
            this.logger.warn(`File processing failed: ${file.originalname}`);
            continue;
          }

          this.logger.debug(`Validating extracted data for: ${file.originalname}`);
          const validationResult = this.invoiceValidator.validateInvoiceData(
            processingResult.data, 
            file.originalname
          );

          if (validationResult.isValid && validationResult.validatedData) {
            results.push({
              ...processingResult,
              validatedData: validationResult.validatedData,
              xmlMappedData: processingResult.data,
            });
          } else {
            results.push({
              fileName: file.originalname,
              success: false,
              errors: (validationResult.errors || ['Error en la validación de datos']).map(error => ({
                code: 'VALIDATION_ERROR',
                message: typeof error === 'string' ? error : error,
                line: 0,
                field: 'validation',
              })),
              xmlMappedData: processingResult.data,
            });
            failedFiles++;
          }
        } catch (fileError) {
          this.logger.error(`Error processing file ${file.originalname}:`, fileError);
          
          results.push({
            fileName: file.originalname,
            success: false,
            errors: [{
              code: 'PROCESSING_ERROR',
              message: fileError.message,
              line: 0,
              field: 'processing',
            }],
            validatedData: null,
          });
          failedFiles++;
        }
      }

      try {
        this.logger.log('Validating for duplicate invoices...');
        
        const validInvoicesForDuplicateCheck = results
          .filter(result => result.success && result.validatedData)
          .map(result => {
            const file = files.find(f => f.originalname === result.fileName);
            return {
              fileName: result.fileName,
              fileBuffer: file?.buffer || Buffer.from(''),
              fileSize: file?.size || 0,
              fileHash: this.calculateFileHash(file?.buffer || Buffer.from('')),
              invoiceNumber: result.validatedData!.number,
              invoiceSeries: result.validatedData!.number?.split('-')[0] || 'unknown',
              invoiceNumeration: result.validatedData!.number,
              supplierRuc: result.validatedData!.ruc_supplier,
              clientRuc: result.validatedData!.ruc,
              invoiceAmount: result.validatedData!.total,
              invoiceDate: result.validatedData?.issuedAt ? DateTimeHelper.parseInvoiceDate(result.validatedData.issuedAt) : DateTimeHelper.now().toDate(),
              invoiceUniqueId: `${result.validatedData!.ruc_supplier}-${result.validatedData!.number}-${result.validatedData?.issuedAt ? DateTimeHelper.parseInvoiceDate(result.validatedData.issuedAt).toISOString().split('T')[0] : DateTimeHelper.now().format('YYYY-MM-DD')}`,
              validationStatus: 'valid' as const,
              processed: false,
              cid: cid || 'unknown',
            };
          })
        
        if (validInvoicesForDuplicateCheck.length > 0) {
          await this.invoiceProcessingService.validateDuplicateInvoices(validInvoicesForDuplicateCheck);
          this.logger.log(`Duplicate validation passed for ${validInvoicesForDuplicateCheck.length} valid invoices`);
        }
        
      } catch (duplicateError) {
        this.logger.error('Duplicate validation failed:', duplicateError.message);
        
        const duplicateErrorResponse: InvoiceProcessingResponse = {
          success: false,
          status: 409,
          message: duplicateError.message,
          data: {
            totalFiles: files.length,
            successfulFiles: 0,
            failedFiles: files.length,
            results: files.map(file => ({
              fileName: file.originalname,
              success: false,
              errors: [{
                code: 'DUPLICATE_INVOICE',
                message: duplicateError.message,
                line: 0,
                field: 'duplicate_validation',
              }],
            })),
            s3Files: [],
            extractedData: files.map(file => ({
              fileName: file.originalname,
              s3Key: null,
              validationData: null,
              xmlMappedData: null,
              validationPassed: false,
              validationErrors: [duplicateError.message],
            })),
            validationSummary: {
              validFiles: 0,
              invalidFiles: files.length,
              validationErrors: files.map(f => ({
                fileName: f.originalname,
                error: duplicateError.message,
                field: 'duplicate_validation',
              })),
            },
          },
        };

        try {
          const defaultCavaliFields = {
            idProceso: 0,
            resultCode: -1,
            message: 'No processed due to duplicate validation',
            statusCode: 409,
          };

          auditBuilder
            .setFinalResponse(duplicateErrorResponse.status, duplicateErrorResponse)
            .setLevel(AuditLevel.WARN)
            .setMessage(`Duplicate invoice validation failed: ${duplicateError.message}`)
            .setCavaliResponse(defaultCavaliFields.idProceso, defaultCavaliFields.resultCode, defaultCavaliFields.message, defaultCavaliFields.statusCode)
            .setMetadata({
              filesProcessed: files.length,
              processNumber,
            });

          const savedAuditLog = await auditBuilder.save();
          const auditLogId = (savedAuditLog as any)._id?.toString() || processNumber.toString();
          
          (duplicateErrorResponse as any).processNumber = processNumber;
          (duplicateErrorResponse as any).auditLogId = auditLogId;
          
        } catch (auditError) {
          this.logger.error('Failed to save duplicate validation audit log:', auditError);
          (duplicateErrorResponse as any).processNumber = processNumber;
          (duplicateErrorResponse as any).auditLogId = processNumber.toString();
        }
        
        return duplicateErrorResponse;
      }

      for (const result of results) {
        if (result.success && result.validatedData) {
          try {
            const file = files.find(f => f.originalname === result.fileName);
            if (file) {
              const s3Result = await this.s3Service.uploadXmlFile(
                file.buffer,
                file.originalname,
                userId,
                result.validatedData.ruc_supplier
              );

              processedFiles.push({
                originalName: file.originalname,
                s3Key: s3Result.s3Key,
                s3Url: s3Result.url,
                size: s3Result.size,
                uploadedAt: DateTimeHelper.now().toDate(),
                validationStatus: 'valid',
              });

              result.s3Key = s3Result.s3Key;
              result.s3Url = s3Result.url;
              successfulFiles++;
            }
          } catch (s3Error) {
            this.logger.error(`S3 upload failed for ${result.fileName}:`, s3Error);
            result.success = false;
            result.errors.push({
              code: 'S3_UPLOAD_ERROR',
              message: s3Error.message,
              line: 0,
              field: 's3_upload',
            });
            failedFiles++;
          }
        } else {
          const file = files.find(f => f.originalname === result.fileName);
          if (file) {
            processedFiles.push({
              originalName: file.originalname,
              s3Key: '',
              s3Url: '',
              size: file.size,
              uploadedAt: DateTimeHelper.now().toDate(),
              validationStatus: 'invalid',
              validationErrors: result.errors?.map(e => e.message) || ['Validation failed'],
            });
          }
        }
      }

      const response: InvoiceProcessingResponse = {
        success: successfulFiles > 0,
        status: successfulFiles > 0 ? 200 : 400,
        message: `Processed ${successfulFiles} valid files, ${failedFiles} failed validations`,
        data: {
          successfulFiles,
          failedFiles,
          totalFiles: files.length,
          results,
          s3Files: processedFiles.filter(f => f.s3Key && f.s3Url),
          extractedData: results
            .map(r => ({
              fileName: r.fileName,
              s3Key: r.s3Key || null,
              validationData: r.validatedData,
              xmlMappedData: r.xmlMappedData || r.data,
              validationPassed: r.success,
              validationErrors: r.success ? [] : r.errors.map(e => e.message),
            })),
          validationSummary: {
            validFiles: results.filter(r => r.success).length,
            invalidFiles: results.filter(r => !r.success).length,
            validationErrors: results
              .filter(r => !r.success)
              .flatMap(r => r.errors.map(e => ({
                fileName: r.fileName,
                error: e.message,
                field: e.field,
              }))),
          },
          sunatInvoiceData: null,
        },
      };

      try {
        auditBuilder
          .setFinalResponse(response.status, response)
          .setLevel(response.success ? AuditLevel.INFO : AuditLevel.WARN)
          .setMessage(`Invoice processing completed: ${response.message}`)
          .setFiles(processedFiles)
          .setMetadata({
            filesProcessed: files.length,
            successfulFiles,
            failedFiles,
            validFilesUploadedToS3: processedFiles.filter(f => f.validationStatus === 'valid').length,
            s3Bucket: processedFiles.some(f => f.s3Key) ? 'configured' : 'not_configured',
            cavaliSent: (response as any).cavaliIntegration?.success ?? false,
            cavaliProcessId: (response as any).cavaliIntegration?.cavaliProcessId,
            cavaliResultCode: (response as any).cavaliIntegration?.cavaliResultCode,
            cavaliMessage: (response as any).cavaliIntegration?.cavaliMessage,
            cavaliError: (response as any).cavaliIntegration?.error,
          });

        const savedAuditLog = await auditBuilder.save();
        const auditLogId = (savedAuditLog as any)._id?.toString() || processNumber.toString();
        
        (response as any).auditLogId = auditLogId;
        
        try {
          await this.saveInvoiceProcessingRecord(
            userId,
            auditLogId,
            processNumber,
            results,
            files,
            cid
          );
        } catch (trackingError) {
          this.logger.error('Failed to save invoice processing tracking, but continuing:', trackingError);
        }

        try {
          if (successfulFiles > 0) {
            this.logger.log(`Attempting to send ${successfulFiles} valid invoices to Cavali for process ${processNumber}`);
            const cavaliResult = await this.sendInvoicesToCavali(processNumber, auditLogId, userId, cid);
            
            if (cavaliResult.success) {
              const cavaliIdProceso = cavaliResult.cavaliResponse?.cavaliFields?.idProceso;
              this.logger.log(`Successfully sent invoices to Cavali for process ${processNumber}, Cavali ID: ${cavaliIdProceso}`);
              
              (response as any).cavaliIntegration = {
                success: true,
                cavaliProcessId: cavaliIdProceso,
                cavaliResultCode: cavaliResult.cavaliResponse?.cavaliFields?.resultCode,
                cavaliMessage: cavaliResult.cavaliResponse?.cavaliFields?.message
              };

              // Actualizar el estado a VERIFICADO cuando el envío a Cavali es exitoso
              await this.invoiceProcessingService.updateState(processNumber, 'VERIFICADO');

              try {
                await this.auditLogService.updateAuditLog(auditLogId, {
                  idProceso: cavaliIdProceso,
                  cavaliIdProceso: cavaliIdProceso,
                  cavaliResultCode: cavaliResult.cavaliResponse?.cavaliFields?.resultCode,
                  cavaliMessage: cavaliResult.cavaliResponse?.cavaliFields?.message,
                  cavaliStatusCode: cavaliResult.cavaliResponse?.status,
                  metadata: JSON.stringify({
                    processNumber: cavaliIdProceso,
                    cavaliIdProceso: cavaliIdProceso,
                    cavaliResultCode: cavaliResult.cavaliResponse?.cavaliFields?.resultCode,
                    cavaliMessage: cavaliResult.cavaliResponse?.cavaliFields?.message,
                    cavaliStatusCode: cavaliResult.cavaliResponse?.status,
                  })
                });
              } catch (updateError) {
                this.logger.warn('Failed to update audit log with Cavali process number:', updateError);
                // No cambiar el estado a ERROR por fallos en actualización del audit log
              }
            } else {
              this.logger.warn(`Failed to send invoices to Cavali for process ${processNumber}:`, cavaliResult.error);
              (response as any).cavaliIntegration = {
                success: false,
                error: cavaliResult.error?.message || 'Unknown error'
              };
              // Solo establecer ERROR cuando realmente falla el envío a Cavali
              await this.invoiceProcessingService.updateState(processNumber, 'ERROR');
            }
          } else {
            this.logger.log(`No valid invoices to send to Cavali for process ${processNumber}`);
            (response as any).cavaliIntegration = {
              success: false,
              error: 'No valid invoices to send'
            };
            // No hay facturas válidas para enviar, mantener estado REGISTRADO
          }
        } catch (cavaliError) {
          this.logger.error(`Error in Cavali integration for process ${processNumber}:`, cavaliError);
          (response as any).cavaliIntegration = {
            success: false,
            error: cavaliError.message || 'Unknown Cavali error'
          };
          // Error crítico en la integración con Cavali
          await this.invoiceProcessingService.updateState(processNumber, 'ERROR');
        }
        
      } catch (auditError) {
        this.logger.error('Failed to save audit log, but continuing with response:', auditError);
      }
      
      this.logger.debug('Files processed and uploaded to S3:', processedFiles.map(f => f.s3Key).filter(Boolean));

      return response;

    } catch (error) {
      this.logger.error('Error in invoice processing with S3 upload:', error);
      
      const errorResponse = {
        success: false,
        status: 500,
        message: 'Internal server error during invoice processing',
        data: {
          successfulFiles: 0,
          failedFiles: files.length,
          totalFiles: files.length,
          results: [],
          s3Files: [],
        },
      };

      try {
        const defaultCavaliFields = {
          idProceso: 0,
          resultCode: -1,
          message: 'No processed due to internal error',
          statusCode: 500,
        };

        auditBuilder
          .setFinalResponse(errorResponse.status, errorResponse)
          .setLevel(AuditLevel.ERROR)
          .setMessage('Invoice processing failed with error')
          .setError(error as Error)
          .setCavaliResponse(defaultCavaliFields.idProceso, defaultCavaliFields.resultCode, defaultCavaliFields.message, defaultCavaliFields.statusCode)
          .setMetadata({
            filesProcessed: files.length,
            error: error.message,
            processedFiles: processedFiles.length,
          });

        if (processedFiles.length > 0) {
          auditBuilder.setFiles(processedFiles);
        }

        await auditBuilder.save();
        this.logger.debug('Error audit log saved successfully');
        
      } catch (auditError) {
        this.logger.error('Failed to save error audit log:', auditError);
      }
      
      if (processedFiles.length > 0) {
        this.logger.debug('Files processed before error:', processedFiles.map(f => f.s3Key).filter(Boolean));
      }

      return errorResponse;
    }
  }

  async sendInvoicesToCavali(
    processNumber: number,
    auditLogId: string,
    userId: string,
    cid: string
  ): Promise<{ success: boolean; cavaliResponse?: any; error?: any }> {
    try {
      this.logger.log(`Sending invoices to Cavali for process ${processNumber}`);
      
      const processingRecord = await this.invoiceProcessingService.getByProcessNumber(processNumber);
      if (!processingRecord) {
        throw new Error(`Invoice processing record not found for process ${processNumber}`);
      }

      const validInvoices = processingRecord.invoices.filter(invoice => 
        invoice.validationStatus === 'valid' && invoice.s3Key
      );

      if (validInvoices.length === 0) {
        this.logger.warn(`No valid invoices found for process ${processNumber}`);
        return { success: false, error: 'No valid invoices to send to Cavali' };
      }

      const cavaliAccessToken = await this.getCavaliAccessToken();
      if (!cavaliAccessToken) {
        throw new Error('Failed to obtain Cavali access token');
      }

      const xmlInvoicesPromises = validInvoices.map(async (invoice) => {
        const xmlContent = await this.getXmlContentFromS3(invoice.s3Key);
        return {
          name: invoice.fileName,
          fileXml: xmlContent
        };
      });

      const xmlInvoices = await Promise.all(xmlInvoicesPromises);

      const xmlData = {
        processDetail: {
          processNumber: processNumber
        },
        invoiceXMLDetail: {
          invoiceXML: xmlInvoices
        }
      };

      const cavaliResponse = await this.cavaliService.addInvoiceXML(xmlData, cavaliAccessToken);
      
      const cavaliFields = CavaliResponseHelper.extractRawResponseFields(cavaliResponse.rawResponse, cavaliResponse.status);
      
      await this.invoiceProcessingService.updateCavaliIntegration({
        processNumber,
        success: true,
        cavaliProcessId: cavaliFields.idProceso,
        cavaliResultCode: cavaliFields.resultCode,
        cavaliMessage: cavaliFields.message,
      });

      this.logger.log(`Successfully sent ${validInvoices.length} invoices to Cavali for process ${processNumber}`);
      
      return { 
        success: true, 
        cavaliResponse: {
          ...cavaliResponse,
          cavaliFields
        }
      };

    } catch (error) {
      this.logger.error(`Error sending invoices to Cavali for process ${processNumber}:`, error);
      
      await this.invoiceProcessingService.updateCavaliIntegration({
        processNumber,
        success: false,
        errorMessage: error.message,
      });

      return { success: false, error };
    }
  }

  private async saveInvoiceProcessingRecord(
    userId: string,
    auditLogId: string,
    processNumber: number,
    results: InvoiceProcessingResult[],
    files: Express.Multer.File[],
    cid: string
  ): Promise<void> {
    const invoices = results.map(result => {
      const file = files.find(f => f.originalname === result.fileName);
      
      return {
        fileName: result.fileName,
        fileBuffer: file?.buffer || Buffer.from(''),
        fileSize: file?.size || 0,
        fileHash: this.calculateFileHash(file?.buffer || Buffer.from('')),
        invoiceNumber: result.validatedData?.number || '',
        invoiceSeries: result.validatedData?.number?.split('-')[0] || 'unknown',
        invoiceNumeration: result.validatedData?.number || '',
        supplierRuc: result.validatedData?.ruc_supplier || '',
        clientRuc: result.validatedData?.ruc || '',
        invoiceAmount: result.validatedData?.total || '',
        invoiceDate: result.validatedData?.issuedAt ? DateTimeHelper.parseInvoiceDate(result.validatedData.issuedAt) : DateTimeHelper.now().toDate(),
        invoiceUniqueId: `${result.validatedData?.ruc_supplier || 'unknown'}-${result.validatedData?.number || 'unknown'}-${result.validatedData?.issuedAt ? DateTimeHelper.parseInvoiceDate(result.validatedData.issuedAt).toISOString().split('T')[0] : DateTimeHelper.now().format('YYYY-MM-DD')}`,
        validationStatus: result.success ? 'valid' as const : 'invalid' as const,
        validationErrors: result.success ? [] : result.errors.map(e => e.message),
        s3Key: result.s3Key,
        s3Url: result.s3Url,
        processed: false,
        cid: cid || 'unknown',
      };
    });

    await this.invoiceProcessingService.createInvoiceProcessing({
      userId,
      auditLogId,
      processNumber,
      totalFiles: results.length,
      successfulFiles: results.filter(r => r.success).length,
      failedFiles: results.filter(r => !r.success).length,
      invoices,
      requestOrigin: 'api',
      cid,
      retryCount: 0,
    });
  }

  async processInvoicesWithBase64(
    requestData: ProcessInvoicesRequestDto,
    userId: string,
    route: string,
    method: string,
    ip: string,
    headers: Record<string, string>,
    auditBody: any,
    skipSendCavali = false,
  ): Promise<InvoiceProcessingResponse> {
    this.logger.log('Iniciando procesamiento de facturas con base64...');
    
    try {
      this.logger.debug('Validating base64 invoices data...');
      const validatedData = this.processInvoicesValidator.validateProcessInvoicesRequest(requestData);
      this.logger.debug('Base64 invoices validation passed');

      const processNumber = DateTimeHelper.generateProcessNumber();

      const auditBuilder = this.auditLogService.createLogBuilder()
        .setUser(userId)
        .setRequest(route, method, ip)
        .setRequestType(RequestType.INVOICE_FILES)
        .setProcessFlag(PROCESS_FLAGS.REGISTER_INVOICE)
        .setClientData(headers, auditBody);

      const processedInvoices: ProcessedInvoiceData[] = [];
      const validationErrors: Array<{ fileName: string; error: string; field?: string; cid?: string }> = [];
      const individualResults: Array<{ cid: string; success: boolean; error?: string; data?: any }> = [];
      const processingResults: InvoiceProcessingResult[] = [];

      for (let i = 0; i < validatedData.invoices.length; i++) {
        const invoice = validatedData.invoices[i];
        const cid = invoice.data.cid;
        
        // Validar si ya existe una factura procesada exitosamente con el mismo CID
        const duplicateCheck = await this.invoiceProcessingService.validateDuplicateByCid(cid);
        if (duplicateCheck.isDuplicate) {
          this.logger.warn(`Duplicate CID detected: ${cid} already processed in process ${duplicateCheck.processNumber}`);
          validationErrors.push({
            fileName: `invoice_${i + 1}`,
            error: `Factura con CID ${cid} ya fue procesada exitosamente en el proceso ${duplicateCheck.processNumber}`,
            field: 'cid',
            cid: cid
          });
          
          individualResults.push({
            cid,
            success: false,
            error: `Factura con CID ${cid} ya fue procesada exitosamente en el proceso ${duplicateCheck.processNumber}`
          });
          
          // Crear audit log para factura duplicada
          await this.createInvoiceAuditLog(
            userId,
            route,
            method,
            ip,
            headers,
            `invoice_${i + 1}`,
            cid,
            'INVOICE_VALIDATION_ERROR',
            { base64: invoice.base64, data: invoice.data },
            { error: `Factura con CID ${cid} ya fue procesada exitosamente en el proceso ${duplicateCheck.processNumber}` },
            false,
            processNumber
          );
          
          continue; // Saltar al siguiente invoice
        }
        
        try {
          this.logger.debug(`Processing invoice ${i + 1}/${validatedData.invoices.length} with CID: ${cid}`);
          
          const fileBuffer = Buffer.from(invoice.base64, 'base64');
          const fileName = `invoice_${i + 1}_${Date.now()}.xml`;
          const fileHash = this.calculateFileHash(fileBuffer);
          
          this.logger.debug(`Processing XML content for invoice ${i + 1}`);
          const processingResult = await this.processSingleFile({
            originalname: fileName,
            buffer: fileBuffer,
            size: fileBuffer.length,
            mimetype: 'application/xml',
            fieldname: 'invoice',
            encoding: '7bit',
            destination: '',
            filename: fileName,
            path: '',
            stream: null as any,
          } as Express.Multer.File);
          
          if (!processingResult.success) {
            this.logger.warn(`XML processing failed for invoice ${i + 1} (CID: ${cid}): ${processingResult.errors?.map(e => e.message).join(', ')}`);
            validationErrors.push(...(processingResult.errors?.map(error => ({
              fileName,
              error: error.message,
              field: error.field,
              cid,
            })) || [{ fileName, error: 'Processing failed', cid }]));
            
            processedInvoices.push({
              fileName,
              fileBuffer,
              fileHash,
              fileSize: fileBuffer.length,
              base64: invoice.base64,
              invoiceNumber: 'unknown',
              invoiceSeries: 'unknown',
              invoiceNumeration: 'unknown',
              supplierRuc: 'unknown',
              clientRuc: 'unknown',
              invoiceAmount: '0',
              invoiceDate: new Date(),
              invoiceUniqueId: `unknown-unknown-${DateTimeHelper.now().format('YYYY-MM-DD')}`,
              validationStatus: 'invalid',
              validationErrors: processingResult.errors?.map(e => e.message) || ['Processing failed'],
              cid: invoice.data.cid,
              ruc: invoice.data.ruc,
              serie: invoice.data.serie,
              number: invoice.data.number,
              ubigeo: invoice.data.ubigeo,
              dataXML: processingResult.data,
              dataBody: invoice.data,
              invoiceData: invoice.data,
            });

                      // Crear audit log para invoice con error de procesamiento
          await this.createInvoiceAuditLog(
            userId,
            route,
            method,
            ip,
            headers,
            fileName,
            cid,
            'INVOICE_PROCESSING_ERROR',
            { base64: invoice.base64, data: invoice.data },
            { error: processingResult.errors?.map(e => e.message).join(', ') || 'Processing failed' },
            false,
            processNumber
          );

          individualResults.push({
            cid,
            success: false,
            error: processingResult.errors?.map(e => e.message).join(', ') || 'Processing failed'
          });
          continue;
          }

          this.logger.debug(`Validating extracted data for invoice ${i + 1}`);
          const validationResult = this.invoiceValidator.validateInvoiceData(
            processingResult.data,
            fileName
          );

          if (!validationResult.isValid) {
            this.logger.warn(`XML validation failed for invoice ${i + 1} (CID: ${cid}): ${validationResult.errors?.join(', ')}`);
            validationErrors.push(...(validationResult.errors?.map(error => ({
              fileName,
              error: typeof error === 'string' ? error : 'Validation error',
              field: 'validation',
              cid,
            })) || [{ fileName, error: 'Validation failed', cid }]));
            
            processedInvoices.push({
              fileName,
              fileBuffer,
              fileHash,
              fileSize: fileBuffer.length,
              base64: invoice.base64,
              invoiceNumber: processingResult.data?.number || 'unknown',
              invoiceSeries: processingResult.data?.serie || 'unknown',
              invoiceNumeration: processingResult.data?.number || 'unknown',
              supplierRuc: processingResult.data?.ruc_supplier || 'unknown',
              clientRuc: processingResult.data?.ruc_client || 'unknown',
              invoiceAmount: processingResult.data?.totalAmount || '0',
              invoiceDate: processingResult.data?.issuedAt ? new Date(processingResult.data.issuedAt) : new Date(),
              invoiceUniqueId: `${processingResult.data?.ruc_supplier || 'unknown'}-${processingResult.data?.number || 'unknown'}-${processingResult.data?.issuedAt ? DateTimeHelper.fromDate(new Date(processingResult.data.issuedAt)).format('YYYY-MM-DD') : 'unknown'}`,
              validationStatus: 'invalid',
              validationErrors: validationResult.errors || ['Validation failed'],
              cid: invoice.data.cid,
              ruc: invoice.data.ruc,
              serie: invoice.data.serie,
              number: invoice.data.number,
              ubigeo: invoice.data.ubigeo,
              dataXML: processingResult.data,
              dataBody: invoice.data,
              invoiceData: invoice.data,
            });

            // Crear audit log para invoice con error de validación
            await this.createInvoiceAuditLog(
              userId,
              route,
              method,
              ip,
              headers,
              fileName,
              cid,
              'INVOICE_VALIDATION_ERROR',
              { base64: invoice.base64, data: invoice.data },
              { error: validationResult.errors?.join(', ') || 'Validation failed' },
              false,
              processNumber
            );

            individualResults.push({
              cid,
              success: false,
              error: validationResult.errors?.join(', ') || 'Validation failed'
            });
            continue;
          }

          this.logger.debug(`XML validation passed for invoice ${i + 1}, uploading to S3`);
          const s3Result = await this.s3Service.uploadXmlFile(fileBuffer, fileName, userId);
          
          processedInvoices.push({
            fileName,
            fileBuffer,
            fileHash,
            fileSize: fileBuffer.length,
            base64: invoice.base64,
            invoiceNumber: processingResult.data.number,
            invoiceSeries: processingResult.data.serie,
            invoiceNumeration: processingResult.data.number,
            supplierRuc: processingResult.data.ruc_supplier,
            clientRuc: processingResult.data.ruc_client,
            invoiceAmount: processingResult.data.totalAmount,
            invoiceDate: new Date(processingResult.data.issuedAt),
            invoiceUniqueId: `${processingResult.data.ruc_supplier}-${processingResult.data.number}-${DateTimeHelper.fromDate(new Date(processingResult.data.issuedAt)).format('YYYY-MM-DD')}`,
            validationStatus: 'valid',
            validationErrors: [],
            s3Key: s3Result.s3Key,
            s3Url: s3Result.url,
            cid: invoice.data.cid,
            ruc: invoice.data.ruc,
            serie: invoice.data.serie,
            number: invoice.data.number,
            ubigeo: invoice.data.ubigeo,
            dataXML: processingResult.data,
            dataBody: invoice.data,
            invoiceData: invoice.data,
          });

          // Crear audit log para invoice exitoso
          await this.createInvoiceAuditLog(
            userId,
            route,
            method,
            ip,
            headers,
            fileName,
            cid,
            'INVOICE_SUCCESS',
            { base64: invoice.base64, data: invoice.data },
            {
              fileName,
              s3Key: s3Result.s3Key,
              s3Url: s3Result.url,
              invoiceNumber: processingResult.data.number,
              supplierRuc: processingResult.data.ruc_supplier,
              clientRuc: processingResult.data.ruc_client,
              totalAmount: processingResult.data.totalAmount,
            },
            true,
            processNumber
          );

          individualResults.push({
            cid,
            success: true,
            data: {
              fileName,
              s3Key: s3Result.s3Key,
              s3Url: s3Result.url,
              invoiceNumber: processingResult.data.number,
              supplierRuc: processingResult.data.ruc_supplier,
              clientRuc: processingResult.data.ruc_client,
              totalAmount: processingResult.data.totalAmount,
            }
          });

          this.logger.debug(`Invoice ${i + 1} processed successfully`);
        } catch (error) {
          this.logger.error(`Error processing invoice ${i + 1} (CID: ${cid}):`, error);
          
          // Crear audit log para error inesperado
          await this.createInvoiceAuditLog(
            userId,
            route,
            method,
            ip,
            headers,
            `invoice_${i + 1}`,
            cid,
            'INVOICE_PROCESSING_ERROR',
            { base64: invoice.base64, data: invoice.data },
            { error: error.message || 'Unexpected error' },
            false,
            processNumber
          );

          validationErrors.push({
            fileName: `invoice_${i + 1}`,
            error: error.message || 'Unexpected error',
            field: 'system',
            cid,
          });

          individualResults.push({
            cid,
            success: false,
            error: error.message || 'Unexpected error'
          });
        }
      }

      const validInvoices = processedInvoices.filter(invoice => invoice.validationStatus === 'valid');
      const invalidInvoices = processedInvoices.filter(invoice => invoice.validationStatus === 'invalid');

      this.logger.debug('Debugging invoice data:');
      processedInvoices.forEach((invoice, index) => {
        this.logger.debug(`Invoice ${index}: cid = ${invoice.cid}, fileName = ${invoice.fileName}`);
      });

      // Solo incluir facturas válidas en el registro de procesamiento
      const mappedInvoices = validInvoices.map(invoice => ({
        fileName: invoice.fileName,
        fileBuffer: invoice.fileBuffer,
        fileHash: invoice.fileHash,
        fileSize: invoice.fileSize,
        invoiceNumber: invoice.invoiceNumber,
        invoiceSeries: invoice.invoiceSeries,
        invoiceNumeration: invoice.invoiceNumeration,
        supplierRuc: invoice.supplierRuc,
        clientRuc: invoice.clientRuc,
        invoiceAmount: invoice.invoiceAmount,
        invoiceDate: invoice.invoiceDate,
        invoiceUniqueId: invoice.invoiceUniqueId,
        validationStatus: invoice.validationStatus,
        validationErrors: invoice.validationErrors || [],
        s3Key: invoice.s3Key,
        s3Url: invoice.s3Url,
        processed: false,
        cid: invoice.cid,
        ruc: invoice.ruc,
        serie: invoice.serie,
        number: invoice.number,
        ubigeo: invoice.ubigeo,
        invoiceData: invoice.invoiceData,
        requestBody: JSON.stringify(invoice.invoiceData),
      }));

      // Crear el processingResult combinando todos los datos extraídos
      const allDataXML = processedInvoices
        .filter(invoice => invoice.dataXML)
        .map(invoice => invoice.dataXML);

      const allDataBody = processedInvoices
        .filter(invoice => invoice.dataBody)
        .map(invoice => invoice.dataBody);

      this.logger.debug('Debugging mapped invoices:');
      mappedInvoices.forEach((invoice, index) => {
        this.logger.debug(`Mapped Invoice ${index}: cid = ${invoice.cid}, fileName = ${invoice.fileName}`);
      });

      this.logger.debug('DataXML to save:', allDataXML.length + ' items');
      this.logger.debug('DataBody to save:', allDataBody.length + ' items');

      let invoiceProcessingData = null;
      let duplicateErrors: Array<{ cid: string; error: string }> = [];

      const initialResponse = {
        success: validInvoices.length > 0,
        status: validInvoices.length > 0 ? 200 : 400,
        message: validInvoices.length > 0 
          ? 'Facturas procesadas exitosamente' 
          : 'Todas las facturas fallaron en la validación',
        data: {
          totalFiles: processedInvoices.length,
          successfulFiles: validInvoices.length,
          failedFiles: invalidInvoices.length,
          results: individualResults,
          validationSummary: {
            validFiles: validInvoices.length,
            invalidFiles: invalidInvoices.length,
            validationErrors: validationErrors.map(e => ({ ...e, cid: e.cid })),
          }
        }
      };

      const initialAuditLog = await auditBuilder
        .setCid(validatedData.invoices[0]?.data?.cid || 'unknown')
        .setLevel(validInvoices.length > 0 ? AuditLevel.INFO : AuditLevel.ERROR)
        .setMessage(`Procesamiento de facturas con base64 completado. ${validInvoices.length} válidas, ${invalidInvoices.length} inválidas`)
        .setFinalResponse(validInvoices.length > 0 ? 200 : 400, initialResponse)
        .setMetadata({
          processNumber,
          totalInvoices: processedInvoices.length,
          validInvoices: validInvoices.length,
          invalidInvoices: invalidInvoices.length,
          validationErrors: validationErrors.map(e => `${e.fileName}: ${e.error}`),
        })
        .save();

      const realAuditLogId = (initialAuditLog as any)._id?.toString();

      this.logger.debug('About to create invoice processing with data:');
      this.logger.debug('mappedInvoices length:', mappedInvoices.length);
      this.logger.debug('DataXML to save:', allDataXML.length + ' items');
      this.logger.debug('DataBody to save:', allDataBody.length + ' items');

      if (validInvoices.length > 0) {
        for (const validInvoice of validInvoices) {
          try {
            const individualProcessNumber = DateTimeHelper.generateProcessNumber();
            
            const mappedInvoice = mappedInvoices.find(inv => inv.cid === validInvoice.cid);
            if (!mappedInvoice) {
              this.logger.warn(`No se encontró invoice mapeado para CID ${validInvoice.cid}`);
              continue;
            }

            const invoiceDataXML = processedInvoices.find(inv => inv.cid === validInvoice.cid)?.dataXML;
            const invoiceDataBody = processedInvoices.find(inv => inv.cid === validInvoice.cid)?.dataBody;

            const individualInvoiceData = await this.invoiceProcessingService.createInvoiceProcessing({
              userId,
              processNumber: individualProcessNumber,
              auditLogId: realAuditLogId,
              cid: validInvoice.cid, // CID específico de esta factura
              totalFiles: 1,
              successfulFiles: 1,
              failedFiles: 0,
              dataXML: invoiceDataXML ? [invoiceDataXML] : [],
              dataBody: invoiceDataBody ? [invoiceDataBody] : [],
              invoices: [mappedInvoice], // Solo esta factura
              integrationVersion: '2.0',
              requestOrigin: 'api',
            });

            this.logger.log(`Registro individual creado para CID ${validInvoice.cid} con processNumber ${individualProcessNumber}`);
            
            if (!invoiceProcessingData) {
              invoiceProcessingData = individualInvoiceData;
            }
          } catch (error) {
            this.logger.warn(`Error creating individual invoice processing record for CID ${validInvoice.cid}: ${error.message}`);
            
            if (error.message.includes('Duplicate invoice detected')) {
              duplicateErrors.push({
                cid: validInvoice.cid,
                error: `Duplicate invoice detected for CID ${validInvoice.cid}: ${error.message}`
              });
            } else {
              duplicateErrors.push({
                cid: validInvoice.cid,
                error: `Failed to create processing record for CID ${validInvoice.cid}: ${error.message}`
              });
            }
          }
        }
      } else {
        this.logger.warn('No valid invoices to create processing record');
      }

      this.logger.debug('Invoice processing record created successfully');

      let cavaliIntegration = null;
      let cavaliResult: any = null;
      const cavaliResults: Array<{ cid: string; success: boolean; processNumber?: number; error?: string }> = [];

      if (validInvoices.length > 0) {
        for (const validInvoice of validInvoices) {
          try {
            const invoiceRecord = await this.invoiceProcessingService.getByCid(validInvoice.cid);
            if (!invoiceRecord) {
              this.logger.warn(`No se encontró registro de procesamiento para CID ${validInvoice.cid}`);
              cavaliResults.push({
                cid: validInvoice.cid,
                success: false,
                error: 'No se encontró registro de procesamiento'
              });
              continue;
            }

            this.logger.log(`Sending invoice with CID ${validInvoice.cid} to Cavali with processNumber ${invoiceRecord.processNumber}`);

            if (!skipSendCavali) {
              const individualCavaliResult = await this.sendInvoicesToCavali(
                invoiceRecord.processNumber, 
                realAuditLogId, 
                userId, 
                validInvoice.cid
              );
              
              if (individualCavaliResult.success) {
                const cavaliIdProceso = individualCavaliResult.cavaliResponse?.cavaliFields?.idProceso;
                this.logger.log(`Successfully sent invoice ${validInvoice.cid} to Cavali. Process ID: ${cavaliIdProceso}`);
                
                cavaliResults.push({
                  cid: validInvoice.cid,
                  success: true,
                  processNumber: invoiceRecord.processNumber
                });

                await this.invoiceProcessingService.updateState(invoiceRecord.processNumber, 'VERIFICADO');
              } else {
                this.logger.warn(`Failed to send invoice ${validInvoice.cid} to Cavali:`, individualCavaliResult.error);
                
                cavaliResults.push({
                  cid: validInvoice.cid,
                  success: false,
                  error: individualCavaliResult.error?.message || 'Unknown error'
                });

                await this.createCavaliServiceAuditLog(
                  userId,
                  route,
                  method,
                  ip,
                  headers,
                  'INVOICE_XML',
                  { processNumber: invoiceRecord.processNumber, invoiceCount: 1, cid: validInvoice.cid },
                  { error: individualCavaliResult.error?.message || 'Unknown error' },
                  false,
                  validInvoice.cid,
                  invoiceRecord.processNumber
                );

                await this.invoiceProcessingService.updateState(invoiceRecord.processNumber, 'ERROR');
              }
            } else {
              this.logger.log(`Skipping Cavali send for invoice with CID ${validInvoice.cid} as per configuration`);
            }
          } catch (cavaliError) {
            this.logger.error(`Error in Cavali integration for CID ${validInvoice.cid}:`, cavaliError);
            
            cavaliResults.push({
              cid: validInvoice.cid,
              success: false,
              error: cavaliError.message || 'Unknown Cavali error'
            });
            // Solo establecer ERROR cuando realmente falla el proceso principal
            await this.invoiceProcessingService.updateState(processNumber, 'ERROR');
          }
        }

        const successfulCavaliSends = cavaliResults.filter(r => r.success).length;
        cavaliIntegration = {
          success: successfulCavaliSends > 0,
          successCount: successfulCavaliSends,
          totalCount: cavaliResults.length,
          results: cavaliResults
        };
      } else {
        this.logger.log(`No valid invoices to send to Cavali`);
        cavaliIntegration = {
          success: false,
          error: 'No valid invoices to send'
        };
      }

      if (cavaliIntegration?.success && cavaliResult) {
        try {
          await this.auditLogService.updateAuditLog(realAuditLogId, {
            idProceso: cavaliIntegration.cavaliProcessId,
            cavaliIdProceso: cavaliIntegration.cavaliProcessId,
            cavaliResultCode: cavaliIntegration.cavaliResultCode,
            cavaliMessage: cavaliIntegration.cavaliMessage,
            cavaliStatusCode: 200,
            cavaliResponseBody: cavaliResult.cavaliResponse ? JSON.stringify(cavaliResult.cavaliResponse) : undefined,
            cavaliResponseHeaders: cavaliResult.cavaliResponse?.headers ? JSON.stringify(cavaliResult.cavaliResponse.headers) : undefined,
            metadata: JSON.stringify({
              processNumber: cavaliIntegration.cavaliProcessId,
              cavaliIdProceso: cavaliIntegration.cavaliProcessId,
              cavaliResultCode: cavaliIntegration.cavaliResultCode,
              cavaliMessage: cavaliIntegration.cavaliMessage,
              cavaliStatusCode: 200,
            })
          });

                      await this.createCavaliServiceAuditLog(
              userId,
              route,
              method,
              ip,
              headers,
              'INVOICE_XML',
              { processNumber, invoiceCount: validInvoices.length },
              cavaliResult.cavaliResponse,
              true,
              validatedData.invoices[0]?.data?.cid || 'unknown',
              processNumber,
              cavaliResult.cavaliResponse
            );

          const invoicesWithAdditionalData = validatedData.invoices.filter(invoice => {
            const data = invoice.data;
            return data && (data.ruc || data.serie || data.number || data.ubigeo);
          });

          // El proceso principal fue exitoso, establecer estado VERIFICADO
          await this.invoiceProcessingService.updateState(processNumber, 'VERIFICADO');
          
          // COMENTADO: No llamar al servicio de información adicional de Cavali por ahora
          // if (invoicesWithAdditionalData.length > 0) {
          //   try {
          //     this.logger.log(`Sending additional invoice information for ${invoicesWithAdditionalData.length} invoices`);
          //     const additionalInfoPayload = this.buildInvoiceInformationPayload(invoicesWithAdditionalData);
          //     
          //     const additionalInfoResult = await this.cavaliService.addInvoiceInformation(
          //       additionalInfoPayload
          //     );
          //
          //                     await this.createCavaliServiceAuditLog(
          //         userId,
          //         route,
          //         method,
          //         ip,
          //         headers,
          //         'INVOICE_ADDITIONAL_INFO',
          //         additionalInfoPayload,
          //         additionalInfoResult,
          //         additionalInfoResult.success,
          //         validatedData.invoices[0]?.data?.cid || 'unknown',
          //         processNumber,
          //         additionalInfoResult
          //       );
          //
          //     if (additionalInfoResult.success) {
          //       this.logger.log('Additional invoice information sent successfully to Cavali');
          //     } else {
          //       this.logger.warn('Failed to send additional invoice information to Cavali:', additionalInfoResult.message);
          //       // NO cambiar el estado a ERROR aquí, ya que el proceso principal fue exitoso
          //     }
          //   } catch (additionalInfoError) {
          //     this.logger.error('Error sending additional invoice information to Cavali:', additionalInfoError);
          //     const additionalInfoPayload = this.buildInvoiceInformationPayload(invoicesWithAdditionalData);
          //                     await this.createCavaliServiceAuditLog(
          //         userId,
          //         route,
          //         method,
          //         ip,
          //         headers,
          //         'INVOICE_ADDITIONAL_INFO',
          //         additionalInfoPayload,
          //         { error: additionalInfoError.message },
          //         false,
          //         validatedData.invoices[0]?.data?.cid || 'unknown',
          //         processNumber
          //       );
          //     // NO cambiar el estado a ERROR aquí, ya que el proceso principal fue exitoso
          //     this.logger.warn('Additional info failed but main process was successful, keeping VERIFICADO state');
          //   }
          // }
          
          // Log para indicar que se omitió el envío de información adicional
          if (invoicesWithAdditionalData.length > 0) {
            this.logger.log(`OMITIDO: ${invoicesWithAdditionalData.length} facturas tienen información adicional pero no se enviará a Cavali por ahora`);
          }
        } catch (updateError) {
          this.logger.warn('Failed to update audit log with Cavali process number:', updateError);
          // NO cambiar el estado a ERROR aquí si es solo un error de actualización del audit log
          // El proceso principal ya fue exitoso
        }
      } else {
        this.logger.log(`No valid invoices to send to Cavali for process ${processNumber}`);
        cavaliIntegration = {
          success: false,
          error: 'No valid invoices to send'
        };
      }

      this.logger.log('Base64 invoices processing completed successfully');
      
              // Combinar errores sin duplicar
        const allValidationErrors = [...validationErrors];
        
        // Agregar errores de duplicados solo si no están ya en validationErrors
        duplicateErrors.forEach(duplicateError => {
          const alreadyExists = allValidationErrors.some(error => 
            error.cid === duplicateError.cid && error.error.includes(duplicateError.error)
          );
          if (!alreadyExists) {
            allValidationErrors.push({
              fileName: 'system',
              error: duplicateError.error,
              field: 'duplicate',
              cid: duplicateError.cid
            });
          }
        });

        const finalIndividualResults = individualResults.map(result => {
          const duplicateError = duplicateErrors.find(e => e.cid === result.cid);
          if (duplicateError) {
            return {
              ...result,
              success: false,
              error: duplicateError.error
            };
          }
          return result;
        });

        // Considerar exitoso si al menos una factura se procesó correctamente
        const successfulCount = finalIndividualResults.filter(r => r.success).length;
        const overallSuccess = successfulCount > 0;
      
      return {
        success: overallSuccess,
        status: overallSuccess ? 200 : 400,
        message: overallSuccess 
          ? `${successfulCount} de ${processedInvoices.length} facturas procesadas exitosamente` 
          : 'Todas las facturas fallaron en el procesamiento',
        auditLogId: realAuditLogId,
        data: {
          totalFiles: processedInvoices.length,
          successfulFiles: finalIndividualResults.filter(r => r.success).length,
          failedFiles: finalIndividualResults.filter(r => !r.success).length,
          results: [],
          individualResults: finalIndividualResults,
          validationSummary: {
            validFiles: finalIndividualResults.filter(r => r.success).length,
            invalidFiles: finalIndividualResults.filter(r => !r.success).length,
            validationErrors: allValidationErrors.map(e => ({ ...e, cid: e.cid })),
          },
          cavaliIntegration,
          idProceso: cavaliIntegration?.success ? cavaliIntegration.cavaliProcessId : 0,
        }
      };

    } catch (error) {
      this.logger.error('Error processing base64 invoices:', error.message);
      
      // Extraer CID del error de validación si está disponible
      let cid = 'unknown';
      if (error.message && error.message.includes('(CID:')) {
        const cidMatch = error.message.match(/\(CID: ([^)]+)\)/);
        if (cidMatch) {
          cid = cidMatch[1];
        }
      }
      
      // Crear audit log para error de validación del DTO
      try {
        await this.createInvoiceAuditLog(
          userId,
          route,
          method,
          ip,
          headers,
          'validation',
          cid,
          'INVOICE_VALIDATION_ERROR',
          requestData,
          { error: error.message },
          false
        );
      } catch (auditError) {
        this.logger.error('Failed to create validation error audit log:', auditError);
      }
      
      // Extraer todos los errores del mensaje
      const validationErrors: Array<{ fileName: string; error: string; field: string; cid: string }> = [];
      
      if (error.message && error.message.includes('; ')) {
        // Múltiples errores separados por '; '
        const errorParts = error.message.split('; ');
        errorParts.forEach(errorPart => {
          const cidMatch = errorPart.match(/\(CID: ([^)]+)\)/);
          const cid = cidMatch ? cidMatch[1] : 'unknown';
          validationErrors.push({
            fileName: 'validation',
            error: errorPart,
            field: 'request',
            cid: cid
          });
        });
      } else {
        // Error único
        validationErrors.push({
          fileName: 'validation',
          error: error.message,
          field: 'request',
          cid: cid
        });
      }
      
      // Determinar el número de archivos basado en el requestData o el mensaje de error
      let totalFiles = 1; // Por defecto 1 si no podemos determinar
      
      // Intentar obtener el número de facturas del requestData
      if (requestData && requestData.invoices && Array.isArray(requestData.invoices)) {
        totalFiles = requestData.invoices.length;
      } else if (error.message && error.message.includes('factura')) {
        // Fallback: extraer del mensaje de error
        const facturaMatch = error.message.match(/factura (\d+)/);
        if (facturaMatch) {
          totalFiles = parseInt(facturaMatch[1]);
        }
      }
      
      return {
        success: false,
        message: error.message,
        status: 400,
        data: {
          totalFiles: totalFiles,
          successfulFiles: 0,
          failedFiles: totalFiles,
          results: [],
          validationSummary: {
            validFiles: 0,
            invalidFiles: totalFiles,
            validationErrors: validationErrors
          },
          internalSuccess: false
        }
      };
    }
  }

  private calculateFileHash(buffer: Buffer): string {
    return createHash('md5').update(buffer).digest('hex');
  }

  private async getXmlContentFromS3(s3Key: string): Promise<string> {
    try {
      const xmlBuffer = await this.s3Service.downloadFile(s3Key);
      return xmlBuffer.toString('base64');
    } catch (error) {
      this.logger.error(`Error retrieving XML content from S3 for key ${s3Key}:`, error);
      throw new Error(`Failed to retrieve XML content from S3: ${error.message}`);
    }
  }

  private async processSingleFile(file: Express.Multer.File): Promise<InvoiceProcessingResult> {
    const result: InvoiceProcessingResult = {
      success: false,
      fileName: file.originalname,
      errors: [],
    };

    try {
      this.logger.debug(`[STEP 1] Processing file: ${file.originalname}, size: ${file.size} bytes`);
      this.logger.debug(`[STEP 1] File buffer status: ${file.buffer ? 'exists' : 'missing'}, type: ${typeof file.buffer}`);
      
      if (file.buffer) {
        this.logger.debug(`[STEP 1] Buffer length: ${file.buffer.length} bytes`);
      }

      // 1. Validar formato de archivo
      this.logger.debug(`[STEP 2] Starting file format validation for: ${file.originalname}`);
      const formatErrors = this.validateFileFormat(file);
      if (formatErrors.length > 0) {
        result.errors.push(...formatErrors);
        this.logger.warn(`[STEP 2] Format validation failed for ${file.originalname}:`, formatErrors);
        return result;
      }
      this.logger.debug(`[STEP 2] File format validation passed for: ${file.originalname}`);

      // 2. Parsear XML
      this.logger.debug(`[STEP 3] Starting XML parsing for: ${file.originalname}`);
      const xmlData = await this.parseXML(file.buffer);
      if (!xmlData) {
        result.errors.push({
          code: 'XML_PARSE',
          message: 'No se pudo analizar el contenido XML',
        });
        this.logger.error(`[STEP 3] XML parsing failed for ${file.originalname}`);
        return result;
      }
      this.logger.debug(`[STEP 3] Successfully parsed XML for ${file.originalname}`);

      // 3. Mapear datos según configuración
      this.logger.debug(`[STEP 4] Starting data mapping for: ${file.originalname}`);
      this.logger.debug(`[STEP 4] XML data structure keys:`, Object.keys(xmlData));
      
      const mappedData = this.mapXMLData(xmlData);
      this.logger.debug(`[STEP 4] Mapped data for ${file.originalname}:`, mappedData);
      
      // 4. Establecer resultado exitoso
      result.data = mappedData;
      result.success = true;

      this.logger.debug(`[STEP 5] File ${file.originalname} processed successfully`);

    } catch (error) {
      this.logger.error(`[ERROR] Unexpected error processing file ${file.originalname}:`, error);
      this.logger.error(`[ERROR] Stack trace:`, error.stack);
      result.errors.push({
        code: 'XML_PARSE',
        message: `Error inesperado: ${error.message}`,
        line: 0,
        field: 'parsing',
      });
    }

    return result;
  }

  private validateFileFormat(file: Express.Multer.File): InvoiceError[] {
    const errors: InvoiceError[] = [];

    if (!file) {
      errors.push({
        code: 'FILE_FORMAT',
        message: 'El archivo no existe o está indefinido',
        line: 0,
        field: 'file',
      });
      return errors;
    }

    if (!file.originalname || file.originalname.trim().length === 0) {
      errors.push({
        code: 'FILE_FORMAT',
        message: 'El nombre del archivo está faltando o está vacío',
        line: 0,
        field: 'filename',
      });
    }

    if (!file.buffer) {
      errors.push({
        code: 'FILE_FORMAT',
        message: 'El buffer del archivo está faltando - el archivo puede no haberse subido correctamente',
        line: 0,
        field: 'buffer',
      });
      return errors;
    }

    if (file.buffer.length === 0) {
      errors.push({
        code: 'FILE_FORMAT',
        message: 'El archivo está vacío (0 bytes)',
        line: 0,
        field: 'size',
      });
      return errors;
    }

    const fileExtension = '.' + file.originalname.split('.').pop()?.toLowerCase();
    if (!this.config.allowedExtensions.includes(fileExtension)) {
      errors.push({
        code: 'FILE_FORMAT',
        message: `Extensión de archivo inválida. Permitidas: ${this.config.allowedExtensions.join(', ')}, recibida: ${fileExtension}`,
        line: 0,
        field: 'extension',
      });
    }

    if (file.mimetype && !(INVOICE_FILE_CONFIG.ALLOWED_MIME_TYPES as readonly string[]).includes(file.mimetype)) {
      errors.push({
        code: 'FILE_FORMAT',
        message: `Tipo MIME inválido. Permitidos: ${INVOICE_FILE_CONFIG.ALLOWED_MIME_TYPES.join(', ')}, recibido: ${file.mimetype}`,
        line: 0,
        field: 'mimetype',
      });
    }

    if (file.size > this.config.maxFileSize) {
      const maxSizeMB = (this.config.maxFileSize / (1024 * 1024)).toFixed(2);
      const fileSizeMB = (file.size / (1024 * 1024)).toFixed(2);
      errors.push({
        code: 'FILE_FORMAT',
        message: `El tamaño del archivo excede el máximo permitido (${maxSizeMB}MB), recibido: ${fileSizeMB}MB`,
        line: 0,
        field: 'size',
      });
    }

    if (file.buffer.length > 0) {
      const contentStart = file.buffer.toString('utf8', 0, Math.min(200, file.buffer.length)).trim();
      if (!contentStart.startsWith('<?xml') && !contentStart.startsWith('<')) {
        errors.push({
          code: 'FILE_FORMAT',
          message: 'El archivo no parece tener un formato XML válido',
          line: 0,
          field: 'content',
        });
      }
    }

    return errors;
  }

  private async parseXML(buffer: Buffer): Promise<any> {
    try {
      if (!buffer) {
        this.logger.error('XML parsing failed: buffer is null or undefined');
        return null;
      }

      if (!Buffer.isBuffer(buffer)) {
        this.logger.error('XML parsing failed: provided data is not a Buffer');
        return null;
      }

      if (buffer.length === 0) {
        this.logger.error('XML parsing failed: buffer is empty');
        return null;
      }

      this.logger.debug(`Parsing XML buffer of ${buffer.length} bytes`);

      // Configuración robusta del parser XML
      const parser = new xml2js.Parser({
        explicitArray: false,
        mergeAttrs: true,
        normalize: true,
        normalizeTags: true,
        trim: true,
        // Configuraciones de seguridad
        strict: false, // Permite XML menos estricto
        async: false,
        attrkey: '$',
        charkey: '_',
        explicitCharkey: false,
        // Límites de seguridad para prevenir ataques XML bomb
        validator: (xpath, currentValue, newValue) => {
          if (typeof newValue === 'string' && newValue.length > 10000) {
            throw new Error('XML element value too large');
          }
          return newValue;
        },
      });

      const xmlString = buffer.toString('utf8');
      
      // Validar que el XML no esté corrupto o truncado
      if (xmlString.length === 0) {
        this.logger.error('XML parsing failed: empty string after buffer conversion');
        return null;
      }
      
      this.logger.debug(`XML string preview: ${xmlString.substring(0, 200)}...`);

      // Verificar que el XML tenga estructura básica válida
      const xmlStartRegex = /<\?xml.*?\?>/i;
      const hasXmlDeclaration = xmlStartRegex.test(xmlString);
      const hasRootElement = xmlString.includes('<') && xmlString.includes('>');
      
      if (!hasRootElement) {
        this.logger.error('XML parsing failed: no valid XML structure found');
        return null;
      }

      if (!hasXmlDeclaration) {
        this.logger.warn('XML parsing: no XML declaration found, but proceeding...');
      }

      const result = await parser.parseStringPromise(xmlString);
      this.logger.debug('XML parsing successful');
      
      // Validar que el resultado no esté vacío
      if (!result || typeof result !== 'object') {
        this.logger.error('XML parsing failed: invalid parsed result');
        return null;
      }
      
      // Debug: Log the structure of the parsed XML
      this.logger.debug('Parsed XML structure (top level keys):', Object.keys(result));
      if (result.invoice || result.Invoice) {
        const invoice = result.invoice || result.Invoice;
        this.logger.debug('Invoice keys:', Object.keys(invoice));
      }
      
      return result;
    } catch (error) {
      this.logger.error('XML parsing failed:', error);
      
      // Log específico para diferentes tipos de errores XML
      if (error.message?.includes('Non-whitespace before first tag')) {
        this.logger.error('XML Error: Invalid characters before XML declaration');
      } else if (error.message?.includes('Unexpected close tag')) {
        this.logger.error('XML Error: Malformed XML structure with mismatched tags');
      } else if (error.message?.includes('Text data outside of root node')) {
        this.logger.error('XML Error: Content outside root element');
      }
      
      return null;
    }
  }

  private mapXMLData(xmlData: any): any {
    const mappedData: any = {};

    try {
      this.logger.debug(`[MAP 1] Starting XML data mapping`);
      
      if (!xmlData) {
        this.logger.warn('[MAP 1] XML data is null or undefined');
        return mappedData;
      }

      this.logger.debug(`[MAP 1] XML data type: ${typeof xmlData}`);
      this.logger.debug(`[MAP 1] XML data keys:`, Object.keys(xmlData));

      // Get the invoice element
      let invoiceElement = xmlData;
      if (xmlData.invoice) {
        this.logger.debug(`[MAP 2] Found xmlData.invoice element`);
        invoiceElement = xmlData.invoice;
      } else if (xmlData.Invoice) {
        this.logger.debug(`[MAP 2] Found xmlData.Invoice element`);
        invoiceElement = xmlData.Invoice;
      } else {
        this.logger.debug(`[MAP 2] Using root xmlData as invoiceElement`);
      }

      this.logger.debug(`[MAP 2] Invoice element type: ${typeof invoiceElement}`);
      if (typeof invoiceElement === 'object' && invoiceElement !== null) {
        this.logger.debug(`[MAP 2] Invoice element keys:`, Object.keys(invoiceElement));
      }

      // Mapear usando los paths definidos
      this.logger.debug(`[MAP 3] Getting field mappings`);
      const fieldMappings = this.getFieldMappings();
      this.logger.debug(`[MAP 3] Field mappings count: ${Object.keys(fieldMappings).length}`);
      
      this.logger.debug(`[MAP 4] Starting field extraction`);
      for (const [fieldName, paths] of Object.entries(fieldMappings)) {
        try {
          this.logger.debug(`[MAP 4] Extracting field: ${fieldName} with paths:`, paths);
          const value = this.extractFieldValue(invoiceElement, paths);
          mappedData[fieldName] = value;
          this.logger.debug(`[MAP 4] Field ${fieldName} = ${value}`);
        } catch (fieldError) {
          this.logger.error(`[MAP 4] Error extracting field ${fieldName}:`, fieldError);
          mappedData[fieldName] = null;
        }
      }

      this.logger.debug(`[MAP 5] Applying detraction logic`);
      // Aplicar lógica de detracción después del mapeo
      this.applyDetractionLogic(mappedData, invoiceElement);
      this.logger.debug(`[MAP 5] Detraction logic completed`);

      // Crear totalAmount a partir de total para compatibilidad
      if (mappedData.total !== undefined && mappedData.total !== null) {
        mappedData.totalAmount = mappedData.total;
      }

      this.logger.debug(`[MAP 6] Final mapped data:`, mappedData);
      return mappedData;
      
    } catch (error) {
      this.logger.error(`[MAP ERROR] Error in mapXMLData:`, error);
      this.logger.error(`[MAP ERROR] Stack trace:`, error.stack);
      return mappedData;
    }
  }

  private applyDetractionLogic(mappedData: any, invoiceElement: any): void {
    try {
      this.logger.debug(`[DETRACTION 1] Starting detraction logic`);
      
      // Obtener el valor de detractionName
      const detractionName = mappedData.detractionName;
      this.logger.debug(`[DETRACTION 1] detractionName value:`, detractionName);
      this.logger.debug(`[DETRACTION 1] detractionName type:`, typeof detractionName);
      
      // Si detractionName no es 'detraccion' (case insensitive)
      if (!detractionName || detractionName.toString().toLowerCase() !== 'detraccion') {
        this.logger.debug(`[DETRACTION 2] DetractionName is not 'detraccion', applying default logic`);
        
        mappedData.percentage_detraction_total = '';
        mappedData.percentage_detraction = '';
        mappedData.detraction = 0;

        this.logger.debug(`[DETRACTION 3] Getting detraction field mappings`);
        const amountPaymentPaths = this.getFieldMappings().detraction;
        this.logger.debug(`[DETRACTION 3] Detraction paths:`, amountPaymentPaths);
        
        if (amountPaymentPaths) {
          this.logger.debug(`[DETRACTION 4] Extracting amount payment value`);
          const amountPayment = this.extractFieldValue(invoiceElement, amountPaymentPaths);
          this.logger.debug(`[DETRACTION 4] amountPayment value:`, amountPayment);
          this.logger.debug(`[DETRACTION 4] mappedData.total value:`, mappedData.total);

          if (amountPayment && mappedData.total) {
            this.logger.debug(`[DETRACTION 5] Parsing float values`);
            const amountPaymentNum = this.safeParseFloat(amountPayment);
            const totalNum = this.safeParseFloat(mappedData.total);
            this.logger.debug(`[DETRACTION 5] amountPaymentNum:`, amountPaymentNum);
            this.logger.debug(`[DETRACTION 5] totalNum:`, totalNum);
            
            if (amountPaymentNum < totalNum && amountPaymentNum >= 0 && totalNum > 0) {
              mappedData.detraction = Math.round((totalNum - amountPaymentNum) * 100) / 100; // Redondear a 2 decimales
              this.logger.debug(`[DETRACTION 5] Calculated detraction:`, mappedData.detraction);
            } else {
              this.logger.debug(`[DETRACTION 5] Condition not met for detraction calculation`);
            }
          } else {
            this.logger.debug(`[DETRACTION 4] Missing amountPayment or total - skipping calculation`);
          }
        } else {
          this.logger.debug(`[DETRACTION 3] No detraction paths found`);
        }
      } else {
        this.logger.debug(`[DETRACTION 2] DetractionName is 'detraccion' - skipping default logic`);
      }
      
      this.logger.debug(`[DETRACTION 6] Detraction logic completed successfully`);
    } catch (error) {
      this.logger.error('[DETRACTION ERROR] Error applying detraction logic:', error);
      this.logger.error('[DETRACTION ERROR] Stack trace:', error.stack);
      // Establecer valores por defecto en caso de error
      mappedData.percentage_detraction_total = '';
      mappedData.percentage_detraction = '';
      mappedData.detraction = 0;
    }
  }

  private safeParseFloat(value: any): number {
    if (value === null || value === undefined || value === '') return 0;
    
    try {
      const stringValue = String(value);
      const parsed = parseFloat(stringValue);
      return isNaN(parsed) ? 0 : parsed;
    } catch (error) {
      this.logger.warn(`Error parsing float value:`, { value, error: error.message });
      return 0;
    }
  }

  private getFieldMappings(): Record<string, string[]> {
    return {
      'ruc_supplier': [
        'cac:signature.cac:signatoryparty.cac:partyidentification.cbc:id',
        'cac:accountingsupplierparty.cac:party.cac:partyidentification.cbc:id',
      ],
      'number': [
        'cbc:id',
      ],
      'ruc_client': [
        'cac:accountingcustomerparty.cac:party.cac:partyidentification.cbc:id',
      ],
      'payment_method': [
        'cac:paymentterms.cbc:paymentmeansid',
      ],
      'currency': [
        'cac:taxtotal.cbc:taxamount.currencyid',
      ],
      'subtotal': [
        'cac:taxtotal.cac:taxsubtotal.cbc:taxableamount',
      ],
      'tax': [
        'cac:taxtotal.cbc:taxamount',
      ],
      'total': [
        'cac:legalmonetarytotal.cbc:payableamount',
      ],
      'duedate': [
        'cac:paymentterms.cbc:paymentduedate',
      ],
      'issuedAt': [
        'cbc:issuedate',
      ],
      'reference': [
        'cac:orderreference.cbc:id',
      ],
      'detraction': [
        'cac:paymentterms.cbc:amount',
      ],
      'name_client': [
        'cac:accountingcustomerparty.cac:party.cac:partyname.cbc:name',
        'cac:accountingcustomerparty.cac:party.cac:partylegalentity.cbc:registrationname',
      ],
      'address_supplier': [
        'cac:AccountingSupplierParty.cac:party.cac:PartyLegalEntity.cac:RegistrationAddress.cac:AddressLine.cbc:Line',
      ],
      'ubigeo_supplier': [
        'cac:AccountingSupplierParty.cac:Party.cac:PartyLegalEntity.cac:RegistrationAddress.cbc:CountrySubentityCode',
      ],
      'address_client': [
        'cac:BuyerCustomerParty.cac:Party.cac:PartyLegalEntity.cac:RegistrationAddress.cac:AddressLine.cbc:Line',
      ],
      'ubigeo_client': [
        'cac:BuyerCustomerParty.cac:Party.cac:PartyLegalEntity.cac:RegistrationAddress.cbc:CountrySubentityCode',
        'cac:AccountingCustomerParty.cac:Party.cac:PartyLegalEntity.cac:RegistrationAddress.cbc:CountrySubentityCode'
      ],
      'description': [
        'cac:invoiceline.cac:item.cbc:description',
      ],
      'percentage_detraction': [
        'cac:paymentterms.cbc:paymentpercent',
      ],
      'percentage_detraction_total': [
        'cac:paymentterms.cbc:note',
      ],
      'detractionName': [
        'cac:paymentterms.cbc:id',
      ],
    };
  }

  private extractFieldValue(invoiceElement: any, paths: string[]): any {
    if (!paths || paths.length === 0) return null;
    
    for (const path of paths) {
      try {
        const value = this.getValueByPath(invoiceElement, path);
        if (value !== null && value !== undefined) {
          // Si el valor es un objeto con atributos XML, extraer el valor principal
          if (typeof value === 'object' && value._ !== undefined) {
            return value._;
          }
          return value;
        }
      } catch (error) {
        this.logger.warn(`Error extracting field value for path ${path}:`, error.message);
        continue; // Intentar con el siguiente path
      }
    }
    return null;
  }

  private getValueByPath(obj: any, path: string): any {
    if (!obj || !path) return null;
    
    try {
      const pathParts = path.split('.');
      let current = obj;
      
      for (const part of pathParts) {
        if (current === null || current === undefined) return null;
        
        if (typeof current === 'object') {
          // Buscar la clave de manera case-insensitive
          const key = Object.keys(current).find(k => 
            k.toLowerCase() === part.toLowerCase()
          );
          
          if (key && current[key] !== undefined) {
            current = current[key];
          } else {
            return null;
          }
        } else {
          return null;
        }
      }
      
      return current;
    } catch (error) {
      this.logger.warn(`Error getting value by path ${path}:`, error.message);
      return null;
    }
  }

  private convertValue(value: any, type: string): any {
    if (value === null || value === undefined) return null;
    
    try {
      return String(value);
    } catch (error) {
      this.logger.warn(`Error converting value to string:`, { value, type, error: error.message });
      return null;
    }
  }

  private getDefaultMappers(): InvoiceMapper[] {
    return [
      // RUC Supplier
      {
        field: 'ruc_supplier',
        xmlPath: 'cac:signature.cac:signatoryparty.cac:partyidentification.cbc:id',
        required: true,
        type: 'string',
        validation: { minLength: 11, maxLength: 11 },
      },
      {
        field: 'ruc_supplier',
        xmlPath: 'cac:accountingsupplierparty.cac:party.cac:partyidentification.cbc:id',
        required: true,
        type: 'string',
        validation: { minLength: 11, maxLength: 11 },
      },
      
      // Invoice Number
      {
        field: 'number',
        xmlPath: 'cbc:id',
        required: true,
        type: 'string',
        validation: { minLength: 1, maxLength: 50 },
      },
      
      // Customer RUC
      {
        field: 'ruc',
        xmlPath: 'cac:accountingcustomerparty.cac:party.cac:partyidentification.cbc:id',
        required: true,
        type: 'string',
        validation: { minLength: 8, maxLength: 11 },
      },
      
      // Payment Method
      {
        field: 'payment_method',
        xmlPath: 'cac:paymentterms.cbc:paymentmeansid',
        required: false,
        type: 'string',
      },
      
      // Currency (from attribute)
      {
        field: 'currency',
        xmlPath: 'cac:taxtotal.cbc:taxamount.currencyid',
        required: true,
        type: 'string',
        validation: { pattern: '^[A-Z]{3}$' },
      },
      
      // Subtotal
      {
        field: 'subtotal',
        xmlPath: 'cac:taxtotal.cac:taxsubtotal.cbc:taxableamount',
        required: true,
        type: 'number',
        validation: { min: 0 },
      },
      
      // Tax
      {
        field: 'tax',
        xmlPath: 'cac:taxtotal.cbc:taxamount',
        required: true,
        type: 'number',
        validation: { min: 0 },
      },
      
      // Total
      {
        field: 'total',
        xmlPath: 'cac:legalmonetarytotal.cbc:payableamount',
        required: true,
        type: 'number',
        validation: { min: 0 },
      },
      
      // Due Date
      {
        field: 'duedate',
        xmlPath: 'cac:paymentterms.cbc:paymentduedate',
        required: false,
        type: 'date',
      },
      
      // Issue Date
      {
        field: 'issuedAt',
        xmlPath: 'cbc:issuedate',
        required: true,
        type: 'date',
      },
      
      // Reference
      {
        field: 'reference',
        xmlPath: 'cac:orderreference.cbc:id',
        required: false,
        type: 'string',
      },
      
      // Detraction
      {
        field: 'detraction',
        xmlPath: 'cac:paymentterms.cbc:amount',
        required: false,
        type: 'number',
        validation: { min: 0 },
      },
      
      // Customer Name
      {
        field: 'name_debtor',
        xmlPath: 'cac:accountingcustomerparty.cac:party.cac:partyname.cbc:name',
        required: true,
        type: 'string',
        validation: { minLength: 1, maxLength: 200 },
      },
      {
        field: 'name_debtor',
        xmlPath: 'cac:accountingcustomerparty.cac:party.cac:partylegalentity.cbc:registrationname',
        required: true,
        type: 'string',
        validation: { minLength: 1, maxLength: 200 },
      },
      
      // Direction/Address
      {
        field: 'direction',
        xmlPath: 'cac:accountingcustomerparty.cac:party.cac:partylegalentity.cac:registrationaddress.cac:addressline.cbc:line',
        required: false,
        type: 'string',
      },
      
      // Description
      {
        field: 'description',
        xmlPath: 'cac:invoiceline.cac:item.cbc:description',
        required: false,
        type: 'string',
      },
      
      // Percentage Detraction
      {
        field: 'percentage_detraction',
        xmlPath: 'cac:paymentterms.cbc:paymentpercent',
        required: false,
        type: 'number',
        validation: { min: 0, max: 100 },
      },
      
      // Percentage Detraction Total
      {
        field: 'percentage_detraction_total',
        xmlPath: 'cac:paymentterms.cbc:note',
        required: false,
        type: 'string',
      },
      
      // Detraction Name
      {
        field: 'detractionName',
        xmlPath: 'cac:paymentterms.cbc:id',
        required: false,
        type: 'string',
      },
    ];
  }

  private extractUbigeoCodes(ubigeo: string): { department: string; province: string; district: string } {
    if (!ubigeo || ubigeo.length !== 6) {
      return { department: '00', province: '00', district: '00' };
    }
    
    return {
      department: ubigeo.substring(0, 2),
      province: ubigeo.substring(2, 4),
      district: ubigeo.substring(4, 6)
    };
  }

  private buildInvoiceInformationPayload(invoices: any[]): any {
    const invoiceInformationAdditional = invoices
      .filter(invoice => {
        const data = invoice.data;
        return data && (data.ruc || data.serie || data.number || data.ubigeo);
      })
      .map(invoice => {
        const data = invoice.data;
        const ubigeoCodes = this.extractUbigeoCodes(data.ubigeo);
        
        const payload = {
          invoiceCode: {
            providerRuc: parseInt(data.ruc) || 0,
            series: (data.serie || '0000').replace('-', '').substring(0, 4).padEnd(4, '0'),
            numeration: parseInt(data.number) || 0,
            invoiceType: '01'
          },
          department: ubigeoCodes.department,
          province: ubigeoCodes.province,
          district: ubigeoCodes.district,
          typePayment: 0
        };

        this.logger.debug('Building invoice information payload for invoice:', {
          originalData: data,
          ubigeoCodes,
          payload
        });

        return payload;
      });

    const finalPayload = {
      invoiceInformationAdditionalDetail: {
        invoiceInformationAdditional
      }
    };

    this.logger.debug('Final invoice information payload:', JSON.stringify(finalPayload, null, 2));

    return finalPayload;
  }

  private async createInvoiceAuditLog(
    userId: string,
    route: string,
    method: string,
    ip: string,
    headers: Record<string, string>,
    fileName: string,
    cid: string,
    serviceType: 'INVOICE_PROCESSING_ERROR' | 'INVOICE_VALIDATION_ERROR' | 'INVOICE_SUCCESS',
    requestData: any,
    responseData: any,
    success: boolean,
    processNumber?: number
  ): Promise<void> {
    const auditBuilder = this.auditLogService.createLogBuilder()
      .setUser(userId)
      .setRequest(route, method, ip)
      .setRequestType(RequestType.INVOICE_FILES)
      .setProcessFlag(PROCESS_FLAGS.REGISTER_INVOICE)
      .setClientData(headers, requestData)
      .setExternalRequest('Invoice Processing', headers, requestData)
      .setExternalResponse(success ? 200 : 500, responseData)
      .setState(success ? 'VERIFICADO' : 'ERROR')
      .setLevel(success ? AuditLevel.INFO : AuditLevel.ERROR)
      .setMessage(
        success 
          ? `Invoice ${fileName} procesado exitosamente`
          : `Error procesando invoice ${fileName}: ${serviceType}`
      )
      .setFinalResponse(success ? 200 : 500, responseData)
      .setCid(cid);

    if (processNumber) {
      auditBuilder.setMetadata({
        processNumber,
        serviceType,
        fileName,
        success
      });
    }

    await auditBuilder.save();
  }

  private async createCavaliServiceAuditLog(
    userId: string,
    route: string,
    method: string,
    ip: string,
    headers: Record<string, string>,
    serviceType: 'INVOICE_XML' | 'INVOICE_ADDITIONAL_INFO',
    requestData: any,
    responseData: any,
    success: boolean,
    cid: string,
    processNumber?: number,
    cavaliResponse?: any
  ): Promise<void> {
    const auditBuilder = this.auditLogService.createLogBuilder()
      .setUser(userId)
      .setRequest(route, method, ip)
      .setRequestType(RequestType.INVOICE_FILES)
      .setProcessFlag(serviceType === 'INVOICE_XML' ? PROCESS_FLAGS.REGISTER_INVOICE : PROCESS_FLAGS.INVOICE_ADDITIONAL_INFO)
      .setClientData(headers, requestData)
      .setExternalRequest('Cavali API', headers, requestData)
      .setExternalResponse(success ? 200 : 500, responseData)
      .setState(success ? 'VERIFICADO' : 'ERROR')
      .setLevel(success ? AuditLevel.INFO : AuditLevel.ERROR)
      .setMessage(
        success 
          ? `Servicio Cavali ${serviceType === 'INVOICE_XML' ? 'XML' : 'Información Adicional'} ejecutado exitosamente`
          : `Error en servicio Cavali ${serviceType === 'INVOICE_XML' ? 'XML' : 'Información Adicional'}`
      )
      .setFinalResponse(success ? 200 : 500, responseData)
      .setCid(cid);

    if (processNumber) {
      auditBuilder.setMetadata({
        processNumber,
        serviceType,
        success
      });
    }

    if (cavaliResponse && success) {
      // Extraer campos de diferentes estructuras de respuesta posibles
      const idProceso = cavaliResponse.idProcess || 
                       cavaliResponse.idProceso || 
                       cavaliResponse.response?.idProceso ||
                       cavaliResponse.data?.response?.idProceso;
      
      const resultCode = cavaliResponse.resultCode || 
                        cavaliResponse.codigoResultado || 
                        cavaliResponse.response?.resultCode ||
                        cavaliResponse.data?.response?.resultCode;
      
      const message = cavaliResponse.message || 
                     cavaliResponse.mensaje || 
                     cavaliResponse.response?.message ||
                     cavaliResponse.data?.response?.message;
      
      const statusCode = cavaliResponse.statusCode || 
                        cavaliResponse.status || 
                        200;

      auditBuilder.setCavaliResponse(
        idProceso,
        resultCode,
        message,
        statusCode,
        cavaliResponse,
        cavaliResponse.headers
      );
    }

    await auditBuilder.save();
  }
}

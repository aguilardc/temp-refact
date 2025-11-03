import {
  Controller,
  Post,
  UseInterceptors,
  UploadedFiles,
  UseGuards,
  BadRequestException,
  Body,
  Req,
  Res,
  Headers,
  HttpStatus,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';
import moment from 'moment';
import { FilesInterceptor } from '@nestjs/platform-express';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { ApiKeyGuard } from '../auth/guards/api-key.guard';
import { InvoiceService } from './services/invoice.service';
import { CavaliService } from './cavali.service';
import { AddInvoiceInformationDto } from './dto/add-invoice-information.dto';
import { AddInvoiceConformityRequestDto, CavaliAddInvoiceConformityDto } from './dto/add-invoice-conformity.dto';
import { TransferAccountantRequestDto, CavaliTransferAccountantDto } from './dto/transfer-accountant.dto';
import { GetSunatInvoiceDto, GetSunatInvoiceResponseDto } from './dto/get-sunat-invoice.dto';
import { StartACVRequestDto } from './dto/start-acv.dto';
import { StartACVResponseDto } from './dto/start-acv-response.dto';
import { GetProcessRequestDto, GetProcessResponseDto } from './dto/get-process.dto';
import { InvoiceProcessingResponseDto, InvoiceAdditionalResponseDto } from './dto/api-response.dto';
import { ErrorResponseDto } from './dto/error-response.dto';
import { Request, Response } from 'express';
import { ConfigService } from '@nestjs/config';
import { AuditLogService } from '../../services/audit-log.service';
import { InvoiceAdditionalInformationService } from '../../services/invoice-additional-information.service';
import { InvoiceProcessingService } from '../../services/invoice-processing.service';
import { StartACVValidatorService } from './services/start-acv-validator.service';
import { AuditLevel, RequestType } from '../../dto/audit-log.dto';
import { DateTimeHelper } from '../../common/constants/datetime.constants';
import { CAVALI_ENDPOINTS, CAVALI_DEFAULT_URLS, CAVALI_USERS } from './constants/cavali.constants';
import { ApiOperation, ApiResponse as SwaggerApiResponse } from '@nestjs/swagger';
import { ResponseMapper } from './utils/response-mapper.util';
import { CavaliResponseHelper, CavaliResponseFields } from './utils/cavali-response-helper.util';
import { PROCESS_FLAGS, ProcessFlag } from '../../common/constants/process-flags.constants';
import { ProcessInvoicesRequestDto } from './dto/process-invoices.dto';
import { ValidationError } from '../../common/errors';
import { TransferAccountantError } from './interfaces/transfer-accountant-error.interface';
import { AddInvoiceConformityError } from './interfaces/add-invoice-conformity.interface';
import { RedeemRequestDto, CavaliRedeemDto } from '../../dto/redeem.dto';
import { RedeemError } from '../../interfaces/redeem.interface';
import { ValidationUtils } from '../../common/utils/validation.util';
import { VALIDATION_RESPONSE_CONSTANTS, VALIDATION_AUDIT_CONSTANTS } from '../../common/constants/validation.constants';
import { InvoiceProcessingDocument } from '../../schemas/invoice-processing.schema';

@Controller('cavali')
@UseGuards(JwtAuthGuard, ApiKeyGuard)
export class InvoiceController {
  private readonly logger = new Logger(InvoiceController.name);

  constructor(
    private readonly invoiceService: InvoiceService,
    private readonly cavaliService: CavaliService,
    private readonly configService: ConfigService,
    private readonly auditLogService: AuditLogService,
    private readonly invoiceAdditionalInformationService: InvoiceAdditionalInformationService,
    private readonly invoiceProcessingService: InvoiceProcessingService,
    private readonly startACVValidator: StartACVValidatorService,
  ) {}

  // Los siguientes métodos ahora usan CavaliResponseHelper para evitar duplicación
  private createDefaultCavaliErrorFields(statusCode?: number): CavaliResponseFields {
    return CavaliResponseHelper.createDefaultErrorFields(statusCode);
  }

  private ensureCavaliFields(cavaliFields: CavaliResponseFields, statusCode?: number): CavaliResponseFields {
    return CavaliResponseHelper.ensureFields(cavaliFields, statusCode);
  }

  private extractCavaliResponseFields(cavaliResponse: any): CavaliResponseFields {
    return CavaliResponseHelper.extractResponseFields(cavaliResponse);
  }

  private extractCavaliFieldsFromRaw(rawResponse: any, statusCode?: number): CavaliResponseFields {
    return CavaliResponseHelper.extractRawResponseFields(rawResponse, statusCode);
  }

  @Post('invoice-with-attachments')
  @UseInterceptors(FilesInterceptor('files', 50))
  @ApiOperation({ 
    summary: 'Procesar archivos de facturas',
    description: 'Procesa archivos XML de facturas (multipart o base64), los valida y los envía a Cavali'
  })
  @SwaggerApiResponse({ 
    status: 200, 
    description: 'Archivos procesados exitosamente',
    type: InvoiceProcessingResponseDto
  })
  async processInvoices(
    @UploadedFiles() files: Express.Multer.File[],
    @Body() body: any,
    @Req() req: Request,
    @Res() res: Response,
    @Headers() headers: Record<string, string>
  ): Promise<any> {
    try {

      if ('invoices' in body && Array.isArray(body.invoices)) {
        this.logger.log('Detectada solicitud con estructura base64, redirigiendo a processInvoicesWithBase64');

        const processInvoicesDto = new ProcessInvoicesRequestDto();
        Object.assign(processInvoicesDto, body);
        
        return this.processInvoicesWithBase64(processInvoicesDto, req, res, headers);
      }

      // Procesamiento tradicional con archivos multipart
      if (!files || files.length === 0) {
        throw new BadRequestException('No se proporcionaron archivos');
      }

      const requestData = this.extractRequestData(req, headers, body.cid);
      
      const result = await this.invoiceService.processInvoiceFilesWithAuditAndS3(
        files,
        requestData.userId,
        requestData.route,
        requestData.method,
        requestData.ip,
        headers,
        requestData.auditBody,
        body.cid
      );

      if (!result.success && (result.status === 409 || result.status === 413)) {
        const errorResponse = {
          success: false,
          message: 'Archivos procesados pero con errores de validación',
          status: result.status,
          data: {
            idProceso: 0,
            auditLogId: result.auditLogId,
            totalFiles: result.data.totalFiles,
            successfulFiles: result.data.successfulFiles,
            failedFiles: result.data.failedFiles,
            validFiles: result.data.validationSummary?.validFiles || 0,
            invalidFiles: result.data.validationSummary?.invalidFiles || 0,
            validationErrors: result.data.validationSummary?.validationErrors || [],
            internalSuccess: false
          }
        };

        return res.status(result.status).json(errorResponse);
      }

      if (!result.success) {
        const errorResponse = {
          success: false,
          message: result.message || 'Error en el procesamiento',
          status: result.status,
          data: {
            idProceso: 0,
            auditLogId: result.auditLogId || DateTimeHelper.generateProcessNumber().toString(),
            totalFiles: result.data?.totalFiles || 0,
            successfulFiles: result.data?.successfulFiles || 0,
            failedFiles: result.data?.failedFiles || 0,
            validationErrors: result.data?.validationSummary?.validationErrors || [],
            internalSuccess: false
          }
        };

        return res.status(result.status).json(errorResponse);
      }

      const successResponse = {
        success: true,
        message: 'Facturas procesadas y enviadas a Cavali exitosamente',
        status: result.status,
        data: {
          idProceso: 0, // Por defecto 0 ya que no está en la respuesta
          auditLogId: result.auditLogId,
          totalFiles: result.data.totalFiles,
          successfulFiles: result.data.successfulFiles,
          failedFiles: result.data.failedFiles,
          validFiles: result.data.validationSummary?.validFiles || 0,
          invalidFiles: result.data.validationSummary?.invalidFiles || 0,
          validationErrors: result.data.validationSummary?.validationErrors || [],
          internalSuccess: true // Por defecto true para procesamiento exitoso
        }
      };

      return res.status(result.status).json(successResponse);

    } catch (error) {
      this.logger.error('Error procesando facturas:', error.message);
      
      if (error instanceof BadRequestException) {
        return res.status(HttpStatus.BAD_REQUEST).json({
          success: false,
          message: error.message,
          status: HttpStatus.BAD_REQUEST,
          data: {
            idProceso: 0,
            auditLogId: DateTimeHelper.generateProcessNumber().toString(),
            totalFiles: 0,
            successfulFiles: 0,
            failedFiles: 0,
            validationErrors: [{ fileName: 'request', error: error.message, field: 'files' }],
            internalSuccess: false
          }
        });
      }

      return res.status(HttpStatus.INTERNAL_SERVER_ERROR).json({
        success: false,
        message: 'Error interno del servidor',
        status: HttpStatus.INTERNAL_SERVER_ERROR,
        data: {
          idProceso: 0,
          auditLogId: DateTimeHelper.generateProcessNumber().toString(),
          totalFiles: 0,
          successfulFiles: 0,
          failedFiles: 0,
          validationErrors: [{ fileName: 'system', error: 'Error interno del servidor', field: 'system' }],
          internalSuccess: false
        }
      });
    }
  }

  @Post('invoice-additional')
  @ApiOperation({ 
    summary: 'Enviar información adicional de facturas a Cavali',
    description: 'Procesa y envía información adicional de facturas al sistema Cavali'
  })
  @SwaggerApiResponse({ 
    status: 200, 
    description: 'Información adicional enviada exitosamente',
    type: InvoiceAdditionalResponseDto
  })
  async addInvoiceInformation(
    @Body() invoiceData: AddInvoiceInformationDto,
    @Req() req: Request,
    @Res() res: Response,
    @Headers() headers: Record<string, string>
  ): Promise<any> {
    const requestData = this.extractRequestDataForAdditional(req, headers, invoiceData);
    let auditLogId: string;

    try {
      const auditLogBuilder = this.auditLogService.createLogBuilder()
        .setUser(requestData.userId)
        .setRequest(requestData.route, requestData.method, requestData.ip)
        .setRequestType(RequestType.INVOICE_ADDITIONAL)
        .setProcessFlag(PROCESS_FLAGS.INVOICE_ADDITIONAL_INFO)
        .setClientData(headers, requestData.auditBody);

      const cavaliResult = await this.cavaliService.addInvoiceInformation(invoiceData);
      const cavaliFields = this.extractCavaliFieldsFromRaw(cavaliResult.rawResponse, cavaliResult.status);

      const baseUrl = this.configService.get<string>('CAVALI_BASE_URL') ?? CAVALI_DEFAULT_URLS.QAE;
      const externalHeaders = {
        'Content-Type': 'application/json',
        'X-API-Key': '[REDACTED]',
        'Authorization': '[REDACTED]',
      };

      const finalLog = await auditLogBuilder
        .setExternalRequest(`${baseUrl}${CAVALI_ENDPOINTS.FACTRACK.ADD_INVOICE_INFORMATION}`, externalHeaders, invoiceData)
        .setExternalResponse(cavaliResult.status ?? 200, cavaliResult.rawResponse)
        .setFinalResponse(HttpStatus.OK, {
          success: true,
          message: 'Información adicional de facturas procesada exitosamente',
          invoiceCount: invoiceData.invoiceInformationAdditionalDetail?.invoiceInformationAdditional?.length ?? 0,
          cavaliIdProceso: cavaliFields.idProceso,
          cavaliResultCode: cavaliFields.resultCode,
        })
        .setCavaliResponse(cavaliFields.idProceso, cavaliFields.resultCode, cavaliFields.message, cavaliFields.statusCode)
        .setLevel(AuditLevel.INFO)
        .setMessage(`Información adicional de facturas procesada exitosamente. Número de proceso: ${cavaliFields.idProceso}`)
        .setMetadata({
          invoiceCount: invoiceData.invoiceInformationAdditionalDetail?.invoiceInformationAdditional?.length ?? 0,
          cavaliIdProceso: cavaliFields.idProceso,
          cavaliResultCode: cavaliFields.resultCode,
          cavaliMessage: cavaliFields.message,
          cavaliStatusCode: cavaliFields.statusCode,
        })
        .save();

      auditLogId = (finalLog as any)._id?.toString();

      await this.saveInvoiceAdditionalInformation(
        requestData.userId,
        auditLogId,
        invoiceData,
        cavaliFields,
        'valid'
      );

      const finalUserResponse = ResponseMapper.mapInvoiceAdditionalResponse(
        cavaliResult,
        auditLogId,
        invoiceData.invoiceInformationAdditionalDetail?.invoiceInformationAdditional?.length ?? 0
      );

      try {
        await this.auditLogService.updateAuditLogResponse(auditLogId, finalUserResponse);
      } catch (updateError) {
        this.logger.warn('Failed to update audit log with final response:', updateError);
      }

      return res.status(cavaliResult.status ?? 200).json(finalUserResponse);

    } catch (error) {
      const isValidationError = error.name === 'ValidationError' || error.constructor.name === 'ValidationError';
      const statusCode = isValidationError ? 400 : (error.response?.status || error.status || 500);
      
      const extractedFields = this.extractCavaliFieldsFromRaw(
        isValidationError ? null : error.response?.data, 
        statusCode
      );
      const cavaliFields = this.ensureCavaliFields(extractedFields, statusCode);
      
      const auditLogBuilder = this.auditLogService.createLogBuilder()
        .setUser(requestData.userId)
        .setRequest(requestData.route, requestData.method, requestData.ip)
        .setRequestType(RequestType.INVOICE_ADDITIONAL)
        .setProcessFlag(PROCESS_FLAGS.INVOICE_ADDITIONAL_INFO)
        .setClientData(headers, requestData.auditBody);

      const baseUrl = this.configService.get<string>('CAVALI_BASE_URL') ?? CAVALI_DEFAULT_URLS.QAE;
      const externalHeaders = {
        'Content-Type': 'application/json',
        'X-API-Key': '[REDACTED]',
        'Authorization': '[REDACTED]',
      };

      const errorLog = await auditLogBuilder
        .setExternalRequest(`${baseUrl}${CAVALI_ENDPOINTS.FACTRACK.ADD_INVOICE_INFORMATION}`, externalHeaders, invoiceData)
        .setExternalResponse(statusCode, isValidationError ? { error: error.message } : (error.response?.data || error))
        .setFinalResponse(statusCode, {
          success: false,
          message: isValidationError ? 'Error de validación en información de facturas' : 'Error al enviar información de facturas a Cavali',
          processNumber: cavaliFields.idProceso,
          error: error.message ?? 'Unknown error',
          cavaliIdProceso: cavaliFields.idProceso,
          cavaliResultCode: cavaliFields.resultCode,
        })
        .setCavaliResponse(cavaliFields.idProceso, cavaliFields.resultCode, cavaliFields.message, cavaliFields.statusCode)
        .setLevel(AuditLevel.ERROR)
        .setMessage(`Error al procesar información adicional de facturas. Número de proceso: ${cavaliFields.idProceso}`)
        .setError(error)
        .setMetadata({
          processNumber: cavaliFields.idProceso,
          invoiceCount: invoiceData.invoiceInformationAdditionalDetail?.invoiceInformationAdditional?.length ?? 0,
          cavaliIdProceso: cavaliFields.idProceso,
          cavaliResultCode: cavaliFields.resultCode,
          cavaliMessage: cavaliFields.message,
          cavaliStatusCode: cavaliFields.statusCode,
        })
        .save();

      auditLogId = (errorLog as any)._id?.toString();

      await this.saveInvoiceAdditionalInformation(
        requestData.userId,
        auditLogId,
        invoiceData,
        cavaliFields,
        'invalid',
        error.message
      );

      const errorResponse = {
        success: false,
        message: isValidationError ? error.message : 'Error al enviar información de facturas a Cavali',
        status: statusCode,
        data: {
          auditLogId,
          invoiceCount: invoiceData.invoiceInformationAdditionalDetail?.invoiceInformationAdditional?.length ?? 0,
          internalSuccess: false,
          idProceso: cavaliFields.idProceso,
          ...(isValidationError && { errors: [error.message] })
        }
      };
      
      return res.status(statusCode).json(errorResponse);
    }
  }

  @Post('transfer-accountant')
  @ApiOperation({ 
    summary: 'Procesar transferencias contables en Cavali',
    description: 'Envía solicitudes de transferencia contable a Cavali para procesamiento usando CID y RUT'
  })
  @SwaggerApiResponse({ 
    status: 200, 
    description: 'Transferencias contables procesadas exitosamente',
    schema: {
      example: {
        success: true,
        message: "Proceso de anotación de cuenta iniciado exitosamente",
        status: 200,
        data: {
          auditLogId: "688138b63cd515a28d762023",
          invoiceCount: 2,
          failedInvoices: 1,
          internalSuccess: true,
          idProceso: 4376215,
          errors: [
            {
              cid: "4b3a1125-c23f-4b02-9243-604fdbe780b1",
              message: "El CID 4b3a1125-c23f-4b02-9243-604fdbe780b1 no existe en la base de datos"
            }
          ]
        }
      }
    }
  })
  @SwaggerApiResponse({ 
    status: 400, 
    description: 'Datos de entrada inválidos',
    schema: {
      example: {
        success: false,
        status: 400,
        message: "Datos de entrada inválidos",
        error: {
          type: "Bad Request",
          details: ["invoices debe contener al menos 1 elemento"]
        }
      }
    }
  })
  @SwaggerApiResponse({ 
    status: 500, 
    description: 'Error interno del servidor o error de Cavali',
    schema: {
      example: {
        success: false,
        message: "Error al procesar transferencias contables en Cavali",
        status: 500,
        data: {
          auditLogId: "507f1f77bcf86cd799439011",
          invoiceCount: 2,
          failedInvoices: 2,
          internalSuccess: false,
          errors: []
        }
      }
    }
  })
  async transferAccountant(
    @Body() transferData: TransferAccountantRequestDto,
    @Req() req: Request,
    @Res() res: Response,
    @Headers() headers: Record<string, string>
  ): Promise<any> {
    const processNumber = DateTimeHelper.generateProcessNumber();
    const requestData = this.extractRequestDataForTransfer(req, headers, transferData);
    let auditLogId: string;
    const errors: TransferAccountantError[] = [];
    const cavaliTransferItems: any[] = [];

    try {
      // 1. Extraer CIDs únicos y validar formato UUID pero NO devolver error inmediatamente
      const cids = transferData.invoices.map(invoice => invoice.cid);

      // Validar formato UUID de los CIDs y agregar errores a la lista general
      const uuidValidationErrors = ValidationUtils.validateUUIDs(cids);
      errors.push(...uuidValidationErrors);

      // Filtrar solo los CIDs con formato UUID válido para buscar en la base de datos
      const validCids = cids.filter(cid => ValidationUtils.isValidUUID(cid));
      const uniqueValidCids = [...new Set(validCids)];

      // 2. Buscar todas las facturas por CID (solo las válidas)
      const foundInvoices = uniqueValidCids.length > 0 
        ? await this.invoiceProcessingService.getByCids(uniqueValidCids)
        : [];

      // 3. Procesar cada invoice del request - solo los CIDs válidos
      for (const requestInvoice of transferData.invoices) {
        // Si el CID ya tiene error de validación UUID, no procesarlo más
        const hasUUIDError = uuidValidationErrors.some(error => error.cid === requestInvoice.cid);
        if (hasUUIDError) {
          continue; // Saltar al siguiente CID
        }

        const transferItem = await this.processInvoiceForTransfer(requestInvoice, foundInvoices, errors);
        if (transferItem) {
          cavaliTransferItems.push(transferItem);
        }
      }

      // 6. Si hay items válidos para enviar a Cavali, proceder
      const { result: cavaliResult, fields: cavaliFields, hasHttpError } = await this.sendTransferToCavali(cavaliTransferItems);

      // 6.1. Si el servicio externo retornó un error HTTP, agregar todos los CIDs procesados como errores
      if (hasHttpError && cavaliTransferItems.length > 0) {
        const httpErrorMessage = cavaliFields.message || 'El servicio externo no devolvió una respuesta esperada';
        
        // Encontrar qué CIDs fueron procesados exitosamente (tienen transferItem)
        for (const requestInvoice of transferData.invoices) {
          const wasProcessedSuccessfully = cavaliTransferItems.some(item => item.holderCode === requestInvoice.rut);
          if (wasProcessedSuccessfully) {
            // Solo agregar el error si no existe ya un error para este CID
            const existingError = errors.find(err => err.cid === requestInvoice.cid);
            if (!existingError) {
              errors.push({
                cid: requestInvoice.cid,
                message: httpErrorMessage
              });
            }
          }
        }
      }

      await Promise.all(
        foundInvoices.map(async (ipr) => {
          ipr.idProceso = cavaliFields.idProceso;

          await this.invoiceProcessingService.updateProcessId(ipr.processNumber, cavaliFields.idProceso);
          this.logger.log(`Actualizado idProceso ${cavaliFields.idProceso} para processNumber ${ipr.processNumber}`)
        }),
      );

      // 7. Crear audit log
      const auditLogBuilder = this.auditLogService.createLogBuilder()
        .setUser(requestData.userId)
        .setRequest(requestData.route, requestData.method, requestData.ip)
        .setRequestType(RequestType.TRANSFER_ACCOUNTANT)
        .setProcessFlag(PROCESS_FLAGS.TRANSFER_ACCOUNTANT)
        .setClientData(headers, requestData.auditBody);

      const baseUrl = this.configService.get<string>('CAVALI_BASE_URL') ?? CAVALI_DEFAULT_URLS.QAE;
      const externalHeaders = {
        'Content-Type': 'application/json',
        'X-API-Key': '[REDACTED]',
        'Authorization': '[REDACTED]',
      };

      const responseData = {
        auditLogId: '',
        invoiceCount: transferData.invoices.length,
        failedInvoices: errors.length,
        internalSuccess: (cavaliResult?.success ?? false) && !hasHttpError,
        idProceso: cavaliFields.idProceso,
        errors
      };

      const finalLog = await auditLogBuilder
        .setExternalRequest(`${baseUrl}${CAVALI_ENDPOINTS.FACTRACK.TRANSFER_ACCOUNTANT}`, externalHeaders, transferData)
        .setExternalResponse(cavaliResult?.status ?? HttpStatus.OK, cavaliResult?.rawResponse ?? {})
        .setFinalResponse(HttpStatus.OK, {
          success: true,
          message: 'Proceso de anotación de cuenta iniciado exitosamente',
          processNumber,
          ...responseData
        })
        .setCavaliResponse(cavaliFields.idProceso, cavaliFields.resultCode, cavaliFields.message, cavaliFields.statusCode)
        .setLevel(AuditLevel.INFO)
        .setMessage(`Transferencias contables procesadas. Exitosas: ${cavaliTransferItems.length}, Errores: ${errors.length}`)
        .setMetadata({
          processNumber,
          totalInvoices: transferData.invoices.length,
          successfulTransfers: cavaliTransferItems.length,
          failedTransfers: errors.length,
          cavaliIdProceso: cavaliFields.idProceso,
          cavaliResultCode: cavaliFields.resultCode,
          cavaliMessage: cavaliFields.message,
          cavaliStatusCode: cavaliFields.statusCode,
        })
        .save();

      auditLogId = (finalLog as any)._id?.toString() ?? processNumber.toString();
      responseData.auditLogId = auditLogId;

      const successResponse = {
        success: true,
        message: "Proceso de anotación de cuenta iniciado exitosamente",
        status: 200,
        data: responseData
      };

      return res.status(200).json(successResponse);

    } catch (error) {
      this.logger.error('Error en transferAccountant:', error);
      
      const auditLogBuilder = this.auditLogService.createLogBuilder()
        .setUser(requestData.userId)
        .setRequest(requestData.route, requestData.method, requestData.ip)
        .setRequestType(RequestType.TRANSFER_ACCOUNTANT)
        .setProcessFlag(PROCESS_FLAGS.TRANSFER_ACCOUNTANT)
        .setClientData(headers, requestData.auditBody);

      const errorLog = await auditLogBuilder
        .setFinalResponse(HttpStatus.INTERNAL_SERVER_ERROR, {
          success: false,
          message: 'Error interno al procesar transferencias contables',
          processNumber,
          error: error.message ?? 'Unknown error',
        })
        .setLevel(AuditLevel.ERROR)
        .setMessage(`Error interno en transferencias contables. Número de proceso: ${processNumber}`)
        .setError(error)
        .save();

      auditLogId = (errorLog as any)._id?.toString() ?? processNumber.toString();

      const errorResponse = {
        success: false,
        message: 'Error interno al procesar transferencias contables',
        status: 500,
        data: {
          auditLogId,
          invoiceCount: transferData.invoices.length,
          failedInvoices: transferData.invoices.length,
          internalSuccess: false,
          errors: []
        }
      };

      return res.status(500).json(errorResponse);
    }
  }

  /**
   * Procesa un solo invoice del request y extrae los datos necesarios para Cavali
   */
  private async processInvoiceForTransfer(
    requestInvoice: { cid: string; rut: string }, 
    foundInvoices: any[], 
    errors: TransferAccountantError[]
  ): Promise<any> {
    const foundInvoice = foundInvoices.find(inv => inv.cid === requestInvoice.cid);
    
    if (!foundInvoice) {
      errors.push({
        cid: requestInvoice.cid,
        message: `El CID ${requestInvoice.cid} no existe en la base de datos`
      });
      return null;
    }

    try {
      // Buscar en el array de invoices del documento
      const invoiceData = foundInvoice.dataXML?.[0];

      console.log(`Procesando invoice para CID ${requestInvoice.cid}:`, invoiceData);


      if (!invoiceData) {
        errors.push({
          cid: requestInvoice.cid,
          message: `No se encontraron datos de factura para el CID ${requestInvoice.cid}`
        });
        return null;
      }


      this.logger.debug(`Procesando invoice para CID ${requestInvoice.cid}:`, invoiceData);
      this.logger.debug(`Datos de transferencia request:`, JSON.stringify(requestInvoice, null, 2));

      if (!invoiceData?.ruc_supplier || !invoiceData?.number) {
        errors.push({
          cid: requestInvoice.cid,
          message: `Datos incompletos de factura para el CID ${requestInvoice.cid}`
        });
        return null;
      }

      const codeArr = (invoiceData.number as string).split('-');

      if (!codeArr || codeArr.length !== 2) {
        errors.push({
          cid: requestInvoice.cid,
          message: `Datos incompletos de factura para el CID ${requestInvoice.cid}`
        });
        return null;
      }

      // Crear item para Cavali
      return {
        providerRuc: parseInt(invoiceData.ruc_supplier),
        series: codeArr[0],
        numeration: parseInt(codeArr[1]),
        invoiceType: "01", // Por defecto
        holderCode: parseInt(requestInvoice.rut),
        participantDestination: 431 // Por defecto .env // TODO: configurar en .env
      };

    } catch (processingError) {
      this.logger.error(`Error procesando CID ${requestInvoice.cid}:`, processingError);
      errors.push({
        cid: requestInvoice.cid,
        message: `Error interno al procesar el CID ${requestInvoice.cid}`
      });
      return null;
    }
  }

  /**
   * Envía los datos a Cavali si hay items válidos para transferencias contables
   */
  private async sendTransferToCavali(cavaliTransferItems: any[]): Promise<{ result: any; fields: any; hasHttpError: boolean }> {
    let cavaliResult = null;
    let cavaliFields = this.createDefaultCavaliErrorFields();
    let hasHttpError = false;

    if (cavaliTransferItems.length > 0) {
      try {
        const loginResponse = await this.cavaliService.login();
        const accessToken = loginResponse.data.access_token;
        
        const cavaliPayload: CavaliTransferAccountantDto = {
          accountingTransferDetail: {
            accountingTransfer: cavaliTransferItems
          }
        };

        cavaliResult = await this.cavaliService.transferAccountant(cavaliPayload, accessToken);
        cavaliFields = this.extractCavaliFieldsFromRaw(cavaliResult.rawResponse, cavaliResult.status);
        
        // Verificar si el código de estado HTTP no está en el rango 2xx
        if (cavaliResult.status && (cavaliResult.status < 200 || cavaliResult.status >= 300)) {
          hasHttpError = true;
          this.logger.warn(`El servicio externo retornó código de estado HTTP ${cavaliResult.status} que será tratado como error`);
        }
        
      } catch (cavaliError) {
        this.logger.error('Error comunicándose con el servicio externo:', cavaliError);
        cavaliFields = this.extractCavaliFieldsFromRaw(cavaliError.response?.data, cavaliError.response?.status);
        hasHttpError = true;
      }
    }

    return { result: cavaliResult, fields: cavaliFields, hasHttpError };
  }

  @Post('get-sunat-invoice')
  @ApiOperation({ 
    summary: 'Consultar facturas en SUNAT a través de Cavali',
    description: 'Envía una consulta de facturas al sistema SUNAT a través de la API de Cavali'
  })
  @SwaggerApiResponse({ 
    status: 200, 
    description: 'Consulta de facturas SUNAT enviada exitosamente',
    type: GetSunatInvoiceResponseDto
  })
  @SwaggerApiResponse({ 
    status: 400, 
    description: 'Datos de entrada inválidos',
    schema: {
      example: {
        success: false,
        message: 'Datos de consulta SUNAT inválidos',
        errors: ['Campo requerido faltante']
      }
    }
  })
  @SwaggerApiResponse({ 
    status: 500, 
    description: 'Error interno del servidor o error de Cavali',
    schema: {
      example: {
        success: false,
        message: 'Error al enviar consulta de facturas SUNAT',
        processNumber: "20250114162834001",
        auditLogId: '507f1f77bcf86cd799439011',
        error: 'Connection timeout'
      }
    }
  })
  async getSunatInvoice(
    @Body() invoiceData: GetSunatInvoiceDto,
    @Req() req: Request,
    @Res() res: Response,
    @Headers() headers: Record<string, string>
  ): Promise<any> {
    const processNumber = DateTimeHelper.generateProcessNumber();
    const requestData = this.extractRequestDataForSunatInvoice(req, headers, invoiceData);
    let auditLogId: string;

    try {
      const auditLogBuilder = this.auditLogService.createLogBuilder()
        .setUser(requestData.userId)
        .setRequest(requestData.route, requestData.method, requestData.ip)
        .setRequestType(RequestType.GET_SUNAT_INVOICE)
        .setProcessFlag(PROCESS_FLAGS.GET_SUNAT_INVOICE)
        .setClientData(headers, requestData.auditBody);

      const cavaliResult = await this.cavaliService.getSunatInvoice(invoiceData);
      const cavaliFields = this.extractCavaliFieldsFromRaw(cavaliResult.rawResponse, cavaliResult.status);

      const baseUrl = this.configService.get<string>('CAVALI_BASE_URL') ?? CAVALI_DEFAULT_URLS.QAE;
      const externalHeaders = {
        'Content-Type': 'application/json',
        'X-API-Key': '[REDACTED]',
        'Authorization': '[REDACTED]',
      };

      const finalLog = await auditLogBuilder
        .setExternalRequest(`${baseUrl}${CAVALI_ENDPOINTS.FACTRACK.GET_SUNAT_INVOICE}`, externalHeaders, invoiceData)
        .setExternalResponse(cavaliResult.status ?? 200, cavaliResult.rawResponse ?? {})
        .setFinalResponse(HttpStatus.OK, {
          success: true,
          message: 'Consulta de facturas SUNAT procesada exitosamente',
          processNumber,
          invoiceCount: invoiceData.invoiceDetail?.invoice?.length ?? 0,
          cavaliIdProceso: cavaliFields.idProceso,
          cavaliResultCode: cavaliFields.resultCode,
          data: cavaliResult?.data, // Los datos de facturas de Cavali
        })
        .setCavaliResponse(cavaliFields.idProceso, cavaliFields.resultCode, cavaliFields.message, cavaliFields.statusCode)
        .setLevel(AuditLevel.INFO)
        .setMessage(`Consulta de facturas SUNAT procesada exitosamente. Número de proceso: ${processNumber}`)
        .setMetadata({
          processNumber,
          invoiceCount: invoiceData.invoiceDetail?.invoice?.length ?? 0,
          cavaliIdProceso: cavaliFields.idProceso,
          cavaliResultCode: cavaliFields.resultCode,
          cavaliMessage: cavaliFields.message,
          cavaliStatusCode: cavaliFields.statusCode,
        })
        .save();

      auditLogId = (finalLog as any)._id?.toString() ?? processNumber.toString();

      const successResponse = ResponseMapper.mapGetSunatInvoiceResponse(
        cavaliResult,
        processNumber,
        auditLogId,
        invoiceData.invoiceDetail?.invoice?.length ?? 0
      );

      return res.status(cavaliResult.status ?? 200).json(successResponse);

    } catch (cavaliError) {
      const extractedFields = this.extractCavaliFieldsFromRaw(cavaliError.response?.data, cavaliError.response?.status ?? cavaliError.status);
      const cavaliFields = this.ensureCavaliFields(extractedFields, cavaliError.response?.status ?? cavaliError.status);

      const auditLogBuilder = this.auditLogService.createLogBuilder()
        .setUser(requestData.userId)
        .setRequest(requestData.route, requestData.method, requestData.ip)
        .setRequestType(RequestType.GET_SUNAT_INVOICE)
        .setProcessFlag(PROCESS_FLAGS.GET_SUNAT_INVOICE)
        .setClientData(headers, requestData.auditBody);

      const baseUrl = this.configService.get<string>('CAVALI_BASE_URL') ?? CAVALI_DEFAULT_URLS.QAE;
      const externalHeaders = {
        'Content-Type': 'application/json',
        'X-API-Key': '[REDACTED]',
        'Authorization': '[REDACTED]',
      };

      const errorLog = await auditLogBuilder
        .setExternalRequest(`${baseUrl}${CAVALI_ENDPOINTS.FACTRACK.GET_SUNAT_INVOICE}`, externalHeaders, invoiceData)
        .setExternalResponse(cavaliError.status ?? cavaliError.response?.status ?? 500, cavaliError.response?.data ?? cavaliError)
        .setFinalResponse(cavaliError.response?.status ?? cavaliError.status ?? 500, {
          success: false,
          message: 'Error al enviar consulta de facturas SUNAT',
          processNumber: cavaliFields.idProceso ?? processNumber,
          error: cavaliError.message ?? 'Unknown error',
          invoiceCount: invoiceData.invoiceDetail?.invoice?.length ?? 0,
          cavaliIdProceso: cavaliFields.idProceso,
          cavaliResultCode: cavaliFields.resultCode,
        })
        .setCavaliResponse(cavaliFields.idProceso, cavaliFields.resultCode, cavaliFields.message, cavaliFields.statusCode)
        .setLevel(AuditLevel.ERROR)
        .setMessage(`Error al procesar consulta de facturas SUNAT. Número de proceso: ${processNumber}`)
        .setError(cavaliError)
        .setMetadata({
          processNumber: cavaliFields.idProceso ?? processNumber,
          invoiceCount: invoiceData.invoiceDetail?.invoice?.length ?? 0,
          cavaliIdProceso: cavaliFields.idProceso,
          cavaliResultCode: cavaliFields.resultCode,
          cavaliMessage: cavaliFields.message,
          cavaliStatusCode: cavaliFields.statusCode,
        })
        .save();

      auditLogId = (errorLog as any)._id?.toString() ?? processNumber.toString();

      const errorResponse = {
        success: false,
        message: 'Error al enviar consulta de facturas SUNAT',
        status: cavaliError.response?.status ?? cavaliError.status ?? 500,
        data: {
          processNumber,
          auditLogId,
          invoiceCount: invoiceData.invoiceDetail?.invoice?.length ?? 0,
          internalSuccess: false,
          idProceso: cavaliFields.idProceso,
        }
      };

      return res.status(cavaliError.response?.status ?? cavaliError.status ?? 500).json(errorResponse);
    }
  }

  @Post('start-acv')
  @ApiOperation({ 
    summary: 'Iniciar proceso de anotación de cuenta (ACV)',
    description: 'Inicia un proceso de anotación de cuenta en Cavali para validar facturas basado en CIDs de facturas procesadas previamente'
  })
  @SwaggerApiResponse({ 
    status: 200, 
    description: 'Proceso de anotación de cuenta iniciado exitosamente',
    type: StartACVResponseDto
  })
  @SwaggerApiResponse({ 
    status: 400, 
    description: 'Error de validación en los datos de entrada',
    type: ErrorResponseDto
  })
  async startACV(
    @Body() acvData: StartACVRequestDto,
    @Req() req: Request,
    @Res() res: Response,
    @Headers() headers: Record<string, string>
  ): Promise<any> {
    const requestData = this.extractRequestDataForACV(req, headers, acvData);
    let auditLogId: string;
    const validationErrors: Array<{cid: string, message: string}> = [];

    try {
      const auditBuilder = this.auditLogService.createLogBuilder()
        .setUser(requestData.userId)
        .setRequest(requestData.route, requestData.method, requestData.ip)
        .setRequestType(RequestType.START_ACV)
        .setProcessFlag(PROCESS_FLAGS.START_ACV)
        .setClientData(headers, requestData.auditBody);

      let hasDuplicateCids = false;
      let uniqueCids: string[] = [];
      
      try {
        this.startACVValidator.validateStartACVRequest(acvData);
        uniqueCids = acvData.invoices;
      } catch (validationError) {
        if (validationError.message.includes('duplicado')) {
          const duplicateCids = acvData.invoices.filter((cid: string, index: number) => 
            acvData.invoices.indexOf(cid) !== index
          );
          const uniqueDuplicates = [...new Set(duplicateCids)];
          
          uniqueDuplicates.forEach(cid => {
            validationErrors.push({
              cid: cid,
              message: `El CID ${cid} está duplicado en la solicitud`
            });
          });
          
          this.logger.debug(`Errores de CIDs duplicados agregados: ${validationErrors.length}`);
          this.logger.debug(`Detectados CIDs duplicados, deteniendo procesamiento`);
          
          const errorLog = await auditBuilder
            .setExternalRequest('N/A', {}, acvData)
            .setExternalResponse(400, { error: 'CIDs duplicados detectados' })
            .setFinalResponse(400, {
              success: false,
              message: 'Error de validación en los datos de entrada',
              error: 'CIDs duplicados detectados',
            })
            .setLevel(AuditLevel.ERROR)
            .setMessage(`Error de validación: CIDs duplicados detectados`)
            .setError(new Error('CIDs duplicados detectados'))
            .setMetadata({
              invoiceCount: acvData.invoices.length,
              failedInvoices: validationErrors.length,
              validationErrors: validationErrors
            })
            .save();

          const auditLogId = (errorLog as any)._id?.toString();

          const errorResponse = {
            success: false,
            message: 'Error de validación en los datos de entrada',
            status: 400,
            data: {
              auditLogId,
              internalSuccess: false,
              idProceso: 0,
              invoiceCount: acvData.invoices.length,
              failedInvoices: validationErrors.length,
              errors: validationErrors
            }
          };
          
          this.logger.debug(`Enviando respuesta de error por CIDs duplicados con ${validationErrors.length} errores`);
          return res.status(400).json(errorResponse);
        } else {
          throw validationError;
        }
      }
      
      // Validar formato UUID de los CIDs únicos pero NO devolver error inmediatamente
      const uuidValidationErrors = ValidationUtils.validateUUIDs(uniqueCids);
      
      // Agregar errores de UUID a la lista general de errores  
      validationErrors.push(...uuidValidationErrors);
      
      // Filtrar solo los CIDs con formato UUID válido para buscar en la base de datos
      const validCids = uniqueCids.filter(cid => ValidationUtils.isValidUUID(cid));
      
      this.logger.debug(`CIDs únicos totales: ${uniqueCids.join(', ')}`);
      this.logger.debug(`CIDs válidos para buscar en DB: ${validCids.join(', ')}`);
      
      const invoiceProcessingRecords = validCids.length > 0 
        ? await this.invoiceProcessingService.getByCids(validCids)
        : [];
      
      this.logger.debug(`Registros encontrados: ${invoiceProcessingRecords.length}`);
      this.logger.debug(`CIDs encontrados: ${invoiceProcessingRecords.map(r => r.cid).join(', ')}`);
      
      const foundCids = invoiceProcessingRecords.map(record => record.cid);
      
      this.logger.debug(`CIDs válidos solicitados: [${validCids.join(', ')}]`);
      this.logger.debug(`CIDs encontrados: [${foundCids.join(', ')}]`);
      
      const missingCids: string[] = [];
      validCids.forEach(cid => {
        if (!foundCids.includes(cid)) {
          missingCids.push(cid);
          this.logger.debug(`CID ${cid} NO encontrado en la base de datos`);
        } else {
          this.logger.debug(`CID ${cid} SÍ encontrado en la base de datos`);
        }
      });
      
      this.logger.debug(`CIDs faltantes: [${missingCids.join(', ')}]`);
      this.logger.debug(`Total de CIDs únicos solicitados: ${uniqueCids.length}`);
      this.logger.debug(`Total de CIDs encontrados: ${foundCids.length}`);
      this.logger.debug(`Total de CIDs faltantes: ${missingCids.length}`);
      
      if (missingCids.length > 0) {
        this.logger.debug(`Agregando ${missingCids.length} errores de CIDs faltantes`);
        missingCids.forEach((cid, index) => {
          this.logger.debug(`Agregando error ${index + 1}/${missingCids.length} para CID: ${cid}`);
          const errorObj = {
            cid: cid,
            message: `El CID ${cid} no existe en la base de datos`
          };
          validationErrors.push(errorObj);
          this.logger.debug(`Error agregado: ${JSON.stringify(errorObj)}`);
        });
        this.logger.debug(`Total de errores después de agregar CIDs faltantes: ${validationErrors.length}`);
        this.logger.debug(`Errores actuales: ${JSON.stringify(validationErrors, null, 2)}`);
      }

      const { transformedData: transformedAcvData, errors: transformationErrors } = this.transformInvoicesToCavaliFormat(invoiceProcessingRecords);
      
      this.logger.debug(`Errores de transformación: ${transformationErrors.length}`);
      if (transformationErrors.length > 0) {
        this.logger.debug(`Errores de transformación: ${JSON.stringify(transformationErrors, null, 2)}`);
      }
      
      validationErrors.push(...transformationErrors);
      this.logger.debug(`Total de errores después de agregar errores de transformación: ${validationErrors.length}`);
      
      if (transformedAcvData.invoiceDetail.invoice.length === 0 && validationErrors.length === 0) {
        validationErrors.push({
          cid: 'general',
          message: 'No se encontraron datos válidos en dataBody para ninguno de los CIDs proporcionados'
        });
      }

      this.logger.debug(`Total final de errores: ${validationErrors.length}`);
      this.logger.debug(`Errores: ${JSON.stringify(validationErrors, null, 2)}`);
      this.logger.debug(`Facturas válidas transformadas: ${transformedAcvData.invoiceDetail.invoice.length}`);
      
      if (transformedAcvData.invoiceDetail.invoice.length === 0) {
        this.logger.debug(`No hay facturas válidas para procesar, enviando errores`);
        
        const errorLog = await auditBuilder
          .setExternalRequest('N/A', {}, acvData)
          .setExternalResponse(400, { error: 'No hay facturas válidas para procesar' })
          .setFinalResponse(400, {
            success: false,
            message: 'Error de validación en los datos de entrada',
            error: 'No hay facturas válidas para procesar',
          })
          .setLevel(AuditLevel.ERROR)
          .setMessage(`Error de validación: No hay facturas válidas para procesar`)
          .setError(new Error('No hay facturas válidas para procesar'))
          .setMetadata({
            invoiceCount: acvData.invoices.length,
            failedInvoices: validationErrors.length,
            validationErrors: validationErrors
          })
          .save();

        const auditLogId = (errorLog as any)._id?.toString();

        const errorResponse = {
          success: false,
          message: 'Error de validación en los datos de entrada',
          status: 400,
          data: {
            auditLogId,
            internalSuccess: false,
            idProceso: 0,
            invoiceCount: acvData.invoices.length,
            failedInvoices: validationErrors.length,
            errors: validationErrors
          }
        };
        
        this.logger.debug(`Enviando respuesta de error con ${validationErrors.length} errores`);
        return res.status(400).json(errorResponse);
      }
      
      this.logger.debug(`Continuando con el proceso de Cavali con ${transformedAcvData.invoiceDetail.invoice.length} facturas válidas`);
      
      this.logger.debug(`Datos transformados para enviar a Cavali: ${JSON.stringify(transformedAcvData, null, 2)}`);
      this.logger.debug(`Total de facturas a procesar: ${transformedAcvData.invoiceDetail.invoice.length}`);
      
      const useMock = this.configService.get<string>('CAVALI_USE_MOCK') === 'true';
      this.logger.debug(`Usando modo ${useMock ? 'MOCK' : 'REAL'} para Cavali`);
      this.logger.debug(`Variable de entorno CAVALI_USE_MOCK: ${this.configService.get<string>('CAVALI_USE_MOCK')}`);
      
      const cavaliAccessToken = await this.getCavaliAccessToken();
      if (!cavaliAccessToken) {
        throw new Error('Failed to obtain Cavali access token');
      }

      let cavaliResult;
      try {
        cavaliResult = useMock 
          ? await this.cavaliService.startACVMock(transformedAcvData)
          : await this.cavaliService.startACV(transformedAcvData, cavaliAccessToken);
        this.logger.debug(`Cavali result obtenido exitosamente`);
      } catch (cavaliError) {
        this.logger.error(`Error en Cavali service: ${cavaliError.message}`);
        this.logger.error(`Error stack: ${cavaliError.stack}`);
        throw cavaliError;
      }
      this.logger.debug(`Respuesta de Cavali: ${JSON.stringify(cavaliResult, null, 2)}`);

      const cavaliFields = this.extractCavaliFieldsFromRaw(cavaliResult.rawResponse, cavaliResult.status);
      this.logger.debug(`Campos extraídos de Cavali: ${JSON.stringify(cavaliFields, null, 2)}`);

      await Promise.all(
        invoiceProcessingRecords.map(async (ipr) => {
          ipr.idProceso = cavaliFields.idProceso;

          await this.invoiceProcessingService.updateProcessId(ipr.processNumber, cavaliFields.idProceso);
          this.logger.log(`Actualizado idProceso ${cavaliFields.idProceso} para processNumber ${ipr.processNumber}`)
        }),
      );

      const baseUrl = this.configService.get<string>('CAVALI_BASE_URL') ?? CAVALI_DEFAULT_URLS.QAE;
      const externalHeaders = {
        'Content-Type': 'application/json',
        'X-API-Key': '[REDACTED]',
        'Authorization': '[REDACTED]',
        'User-Agent': 'Valux-Cavali-Integration/1.0',
      };

      this.logger.debug(`Creando audit log con datos:`, {
        baseUrl,
        endpoint: CAVALI_ENDPOINTS.FACTRACK.START_ACV,
        cavaliStatus: cavaliResult.status,
        cavaliFields: cavaliFields
      });
      
      let auditLog;
      try {
        auditLog = await auditBuilder
          .setExternalRequest(`${baseUrl}${CAVALI_ENDPOINTS.FACTRACK.START_ACV}`, externalHeaders, transformedAcvData)
          .setExternalResponse(cavaliResult.status, cavaliResult.rawResponse)
          .setCavaliResponse(cavaliFields.idProceso, cavaliFields.resultCode, cavaliFields.message, cavaliFields.statusCode)
          .setLevel(cavaliResult.success ? AuditLevel.INFO : AuditLevel.ERROR)
          .setMessage(`Proceso de anotación de cuenta ${cavaliResult.success ? 'iniciado' : 'falló'}. Número de proceso: ${cavaliFields.idProceso}`)
          .setMetadata({
            invoiceCount: acvData.invoices.length,
            cavaliIdProceso: cavaliFields.idProceso,
            cavaliResultCode: cavaliFields.resultCode,
            cavaliMessage: cavaliFields.message,
            cavaliStatusCode: cavaliFields.statusCode,
          })
          .setFinalResponse(cavaliResult.status ?? 200, {
            success: true,
            message: 'Proceso de anotación de cuenta iniciado exitosamente',
            processNumber: cavaliFields.idProceso,
            invoiceCount: acvData.invoices.length,
            cavaliIdProceso: cavaliFields.idProceso,
            cavaliResultCode: cavaliFields.resultCode,
          })
          .save();
        
        this.logger.debug(`Audit log creado exitosamente`);
      } catch (auditError) {
        this.logger.error(`Error creando audit log: ${auditError.message}`);
        this.logger.error(`Audit error stack: ${auditError.stack}`);
        throw auditError;
      }

      auditLogId = auditLog._id?.toString();

      const finalUserResponse = ResponseMapper.mapStartACVResponse(
        cavaliResult,
        auditLogId,
        acvData.invoices.length,
        validationErrors.length
      );
      
      if (validationErrors.length > 0) {
        this.logger.debug(`Proceso exitoso pero con ${validationErrors.length} errores de validación`);
        finalUserResponse.data.errors = validationErrors;
      }

      try {
        await this.auditLogService.updateAuditLogResponse(auditLogId, finalUserResponse);
      } catch (updateError) {
        this.logger.warn('Failed to update audit log with final response:', updateError);
      }

      return res.status(cavaliResult.status || 200).json(finalUserResponse);

    } catch (error) {
      const isValidationError = error.name === 'ValidationError' || error.constructor.name === 'ValidationError';
      const isBadRequest = error instanceof BadRequestException;
      const statusCode = isValidationError ?? isBadRequest ? 400 : (error.response?.status ?? error.status ?? 500);
      
      let errorType = 'CavaliError';
      if (isValidationError) {
        errorType = 'ValidationError';
      } else if (isBadRequest) {
        errorType = 'BadRequest';
      }
      
      this.logger.debug(`Error capturado: ${error.message}`);
      this.logger.debug(`Tipo de error: ${errorType}`);
      
      const extractedFields = this.extractCavaliFieldsFromRaw(
        isValidationError ?? isBadRequest ? null : error.response?.data, 
        statusCode
      );
      const cavaliFields = this.ensureCavaliFields(extractedFields, statusCode);
      
      const auditLogBuilder = this.auditLogService.createLogBuilder()
        .setUser(requestData.userId)
        .setRequest(requestData.route, requestData.method, requestData.ip)
        .setRequestType(RequestType.START_ACV)
        .setProcessFlag(PROCESS_FLAGS.START_ACV)
        .setClientData(headers, requestData.auditBody);

      const baseUrl = this.configService.get<string>('CAVALI_BASE_URL') ?? CAVALI_DEFAULT_URLS.QAE;
      const externalHeaders = {
        'Content-Type': 'application/json',
        'X-API-Key': '[REDACTED]',
        'Authorization': '[REDACTED]',
        'User-Agent': 'Valux-Cavali-Integration/1.0',
      };

      const errorLog = await auditLogBuilder
        .setExternalRequest(`${baseUrl}${CAVALI_ENDPOINTS.FACTRACK.START_ACV}`, externalHeaders, acvData)
        .setExternalResponse(statusCode, isValidationError ?? isBadRequest ? { error: error.message } : (error.response?.data ?? error))
        .setFinalResponse(statusCode, {
          success: false,
          message: isValidationError ?? isBadRequest ? error.message : 'Error al iniciar proceso de anotación de cuenta en Cavali',
          processNumber: cavaliFields.idProceso,
          error: error.message ?? 'Unknown error',
          cavaliIdProceso: cavaliFields.idProceso,
          cavaliResultCode: cavaliFields.resultCode,
        })
        .setCavaliResponse(cavaliFields.idProceso, cavaliFields.resultCode, cavaliFields.message, cavaliFields.statusCode)
        .setLevel(AuditLevel.ERROR)
        .setMessage(`Error al procesar anotación de cuenta. Número de proceso: ${cavaliFields.idProceso}`)
        .setError(error)
        .setMetadata({
          processNumber: cavaliFields.idProceso,
          invoiceCount: acvData.invoices.length,
          cavaliIdProceso: cavaliFields.idProceso,
          cavaliResultCode: cavaliFields.resultCode,
          cavaliMessage: cavaliFields.message,
          cavaliStatusCode: cavaliFields.statusCode,
        })
        .save();

      auditLogId = (errorLog as any)._id?.toString();

      let errorResponse;
      let allErrors: {cid: string, message: string}[] = [];
      
      if (isValidationError || isBadRequest) {
        errorResponse = {
          success: false,
          message: 'Error de validación en los datos de entrada',
          status: statusCode,
          data: {
            auditLogId,
            internalSuccess: false,
            idProceso: cavaliFields.idProceso,
            invoiceCount: acvData.invoices.length,
            failedInvoices: 1,
            errors: [{
              cid: 'unknown',
              message: error.message
            }]
          }
        };
      } else {
        this.logger.debug(`Error de Cavali detectado. Validaciones previas: ${validationErrors.length}`);
        
        if (validationErrors && validationErrors.length > 0) {
          this.logger.debug(`Agregando ${validationErrors.length} errores de validación previos`);
          allErrors.push(...validationErrors);
        }
        
        const processedCids = acvData.invoices.filter(cid => 
          !validationErrors.some(err => err.cid === cid)
        );
        
        if (processedCids.length > 0) {
          this.logger.debug(`Agregando error de Cavali para CIDs procesados: ${processedCids.join(', ')}`);
          processedCids.forEach(cid => {
            allErrors.push({
              cid: cid,
              message: `Error de Cavali al procesar este CID: ${error.message || 'Error interno del servidor'}`
            });
          });
        } else {
          this.logger.debug(`No hay CIDs válidos procesados, agregando error general de Cavali`);
          allErrors.push({
            cid: 'cavali',
            message: `Error de Cavali: ${error.message || 'Error interno del servidor'}`
          });
        }
        
        this.logger.debug(`Total de errores combinados: ${allErrors.length}`);
        
        errorResponse = {
          success: false,
          message: 'Error al iniciar proceso de anotación de cuenta en Cavali',
          status: statusCode,
          data: {
            auditLogId,
            internalSuccess: false,
            idProceso: cavaliFields.idProceso,
            invoiceCount: acvData.invoices.length,
            failedInvoices: allErrors.length,
            errors: allErrors
          }
        };
      }

      return res.status(statusCode).json(errorResponse);
    }
  }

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

  @Post('send-to-cavali')
  @ApiOperation({ 
    summary: 'Enviar facturas procesadas a Cavali',
    description: 'Envía facturas previamente procesadas y validadas a Cavali'
  })
  @SwaggerApiResponse({ 
    status: 200, 
    description: 'Facturas enviadas a Cavali exitosamente',
    schema: {
      example: {
        success: true,
        message: 'Facturas enviadas a Cavali exitosamente',
        data: {
          processNumber: "20250114162834001",
          auditLogId: '507f1f77bcf86cd799439011',
          cavaliProcessId: 12345,
          cavaliResultCode: 0,
          cavaliMessage: 'Proceso iniciado correctamente'
        }
      }
    }
  })
  @SwaggerApiResponse({ 
    status: 400, 
    description: 'Datos de entrada inválidos',
    schema: {
      example: {
        success: false,
        message: 'Process number is required',
        error: 'Bad Request'
      }
    }
  })
  @SwaggerApiResponse({ 
    status: 404, 
    description: 'Proceso no encontrado',
    schema: {
      example: {
        success: false,
        message: 'Invoice processing record not found for process "20250114162834001"',
        error: 'Not Found'
      }
    }
  })
  async sendToCavali(
    @Body() body: { processNumber: number },
    @Req() req: Request,
    @Res() res: Response,
    @Headers() headers: Record<string, string>
  ): Promise<any> {
    try {
      if (!body.processNumber) {
        throw new BadRequestException('Process number is required');
      }

      const requestData = this.extractRequestDataForCavali(req, headers, body.processNumber);
      const processNumber = body.processNumber;

      const result = await this.invoiceService.sendInvoicesToCavali(
        processNumber,
        requestData.auditLogId,
        requestData.userId,
        requestData.cid
      );

      if (!result.success) {
        const errorResponse = {
          success: false,
          message: result.error?.message ?? 'Error al enviar facturas a Cavali',
          status: 500,
          data: {
            processNumber,
            error: result.error?.message ?? 'Unknown error'
          }
        };

        return res.status(500).json(errorResponse);
      }

      const successResponse = {
        success: true,
        message: 'Facturas enviadas a Cavali exitosamente',
        data: {
          processNumber,
          auditLogId: requestData.auditLogId,
          cavaliProcessId: result.cavaliResponse?.cavaliFields?.idProceso,
          cavaliResultCode: result.cavaliResponse?.cavaliFields?.resultCode,
          cavaliMessage: result.cavaliResponse?.cavaliFields?.message
        }
      };

      return res.status(200).json(successResponse);

    } catch (error) {
      if (error instanceof BadRequestException) {
        return res.status(400).json({
          success: false,
          message: error.message,
          error: 'Bad Request'
        });
      }

      if (error.message?.includes('not found')) {
        return res.status(404).json({
          success: false,
          message: error.message,
          error: 'Not Found'
        });
      }

      throw new InternalServerErrorException(
        `Error enviando facturas a Cavali: ${error.message}`
      );
    }
  }

  @Post('get-process')
  @ApiOperation({
    summary: 'Consultar información de un proceso en Cavali',
    description: 'Consulta el estado y detalles de un proceso específico en Cavali'
  })
  @SwaggerApiResponse({
    status: 200,
    description: 'Proceso consultado exitosamente',
    type: GetProcessResponseDto
  })
  async obtenerProceso(
    @Body() processData: GetProcessRequestDto,
    @Req() req: Request,
    @Res() res: Response,
    @Headers() headers: Record<string, string>
  ): Promise<any> {
    const processNumber = DateTimeHelper.generateProcessNumber();
    const requestData = this.extractRequestDataForProcess(req, headers, processData);
    let auditLogId: string;

    try {
      const auditBuilder = this.auditLogService.createLogBuilder()
        .setUser(requestData.userId)
        .setRequest(requestData.route, requestData.method, requestData.ip)
        .setRequestType(RequestType.GET_PROCESS)
        .setProcessFlag(PROCESS_FLAGS.GET_PROCESS)
        .setClientData(headers, requestData.auditBody);

      const cavaliResult = await this.cavaliService.getProcess(processData);
      const requestedProcessId = processData?.ProcessFilter?.idProcess ?? 0;
      const processDataFromCavali = cavaliResult.data?.response?.Process;

      const baseUrl = this.configService.get<string>('CAVALI_BASE_URL') ?? CAVALI_DEFAULT_URLS.QAE;
      const externalHeaders = {
        'Content-Type': 'application/json',
        'X-API-Key': '[REDACTED]',
        'Authorization': '[REDACTED]',
        'User-Agent': 'Valux-Cavali-Integration/1.0',
      };

      const auditLog = await auditBuilder
        .setExternalRequest(`${baseUrl}${CAVALI_ENDPOINTS.FACTRACK.GET_PROCESS}`, externalHeaders, processData)
        .setExternalResponse(cavaliResult.status, cavaliResult.rawResponse)
        .setFinalResponse(HttpStatus.OK, {
          success: true,
          message: 'Proceso consultado exitosamente',
          requestedProcessId,
          processFound: !!processDataFromCavali,
        })
        .setCavaliResponse(processDataFromCavali?.idProcess ?? 0, 0, 'Consulta exitosa', cavaliResult.status)
        .setLevel(cavaliResult.success ? AuditLevel.INFO : AuditLevel.ERROR)
        .setMessage(`Proceso consultado ${cavaliResult.success ? 'exitosamente' : 'falló'}. ID del proceso: ${requestedProcessId}`)
        .setMetadata({
          processNumber,
          requestedProcessId,
          processFound: !!processDataFromCavali,
          processIdFromCavali: processDataFromCavali?.idProcess,
          processState: processDataFromCavali?.state,
          processDate: processDataFromCavali?.date,
        })
        .save();

      auditLogId = (auditLog as any)._id?.toString() || processNumber.toString();

      const finalUserResponse = ResponseMapper.mapGetProcessResponse(
        cavaliResult,
        auditLogId,
        requestedProcessId
      );

      try {
        await this.auditLogService.updateAuditLogResponse(auditLogId, finalUserResponse);
      } catch (updateError) {
        this.logger.warn('Failed to update audit log with final response:', updateError);
      }

      return res.status(cavaliResult.status ?? 200).json(finalUserResponse);

    } catch (error) {
      const isValidationError = error.name === 'ValidationError' || error.constructor.name === 'ValidationError';
      const statusCode = isValidationError ? 400 : (error.response?.status || error.status || 500);
      const requestedProcessId = processData?.ProcessFilter?.idProcess ?? 0;
      
      const auditLogBuilder = this.auditLogService.createLogBuilder()
        .setUser(requestData.userId)
        .setRequest(requestData.route, requestData.method, requestData.ip)
        .setRequestType(RequestType.GET_PROCESS)
        .setProcessFlag(PROCESS_FLAGS.GET_PROCESS)
        .setClientData(headers, requestData.auditBody);

      const baseUrl = this.configService.get<string>('CAVALI_BASE_URL') ?? CAVALI_DEFAULT_URLS.QAE;
      const externalHeaders = {
        'Content-Type': 'application/json',
        'X-API-Key': '[REDACTED]',
        'Authorization': '[REDACTED]',
        'User-Agent': 'Valux-Cavali-Integration/1.0',
      };

      const errorLog = await auditLogBuilder
        .setExternalRequest(`${baseUrl}${CAVALI_ENDPOINTS.FACTRACK.GET_PROCESS}`, externalHeaders, processData)
        .setExternalResponse(statusCode, isValidationError ? { error: error.message } : (error.response?.data ?? error))
        .setFinalResponse(statusCode, {
          success: false,
          message: isValidationError ? 'Error de validación en consulta de proceso' : 'Error al consultar proceso en Cavali',
          requestedProcessId,
          error: error.message ?? 'Unknown error',
        })
        .setCavaliResponse(0, -1, error.message ?? 'Error en consulta', statusCode)
        .setLevel(AuditLevel.ERROR)
        .setMessage(`Error al consultar proceso. ID del proceso: ${requestedProcessId}`)
        .setError(error)
        .setMetadata({
          processNumber,
          requestedProcessId,
          errorType: isValidationError ? 'validation' : 'cavali',
          errorMessage: error.message,
        })
        .save();

      auditLogId = (errorLog as any)._id?.toString() ?? processNumber.toString();

      const errorResponse = {
        success: false,
        message: isValidationError ? 'Error de validación en consulta de proceso' : 'Error al consultar proceso en Cavali',
        status: statusCode,
        data: {
          idProceso: 0,
          auditLogId,
          processData: null,
          internalSuccess: false,
        }
      };

      try {
        await this.auditLogService.updateAuditLogResponse(auditLogId, errorResponse);
      } catch (updateError) {
        this.logger.warn('Failed to update audit log with error response:', updateError);
      }

      return res.status(statusCode).json(errorResponse);
    }
  }

  @Post('add-invoice-conformity')
  @ApiOperation({ 
    summary: 'Agregar conformidad de facturas en Cavali',
    description: 'Envía conformidad de facturas previamente procesadas a Cavali basándose en CIDs'
  })
  @SwaggerApiResponse({ 
    status: 200, 
    description: 'Conformidad de facturas procesada exitosamente',
    schema: {
      example: {
        success: true,
        message: "Conformidad de facturas procesada exitosamente",
        status: 200,
        data: {
          auditLogId: "688138b63cd515a28d762023",
          invoiceCount: 2,
          failedInvoices: 0,
          internalSuccess: true,
          idProceso: 4376215,
          errors: []
        }
      }
    }
  })
  @SwaggerApiResponse({ 
    status: 400, 
    description: 'Datos de entrada inválidos',
    schema: {
      example: {
        success: false,
        status: 400,
        message: "Datos de entrada inválidos",
        error: {
          type: "Bad Request",
          details: ["invoices debe contener al menos 1 elemento"]
        }
      }
    }
  })
  @SwaggerApiResponse({ 
    status: 500, 
    description: 'Error interno del servidor o error del servicio externo',
    schema: {
      example: {
        success: false,
        message: "Error al procesar conformidad de facturas",
        status: 500,
        data: {
          auditLogId: "507f1f77bcf86cd799439011",
          invoiceCount: 2,
          failedInvoices: 2,
          internalSuccess: false,
          idProceso: null,
          errors: [
            {
              cid: "4b3a1125-c23f-4b02-9243-604fdbe780b8",
              message: "El servicio externo no devolvió una respuesta esperada"
            }
          ]
        }
      }
    }
  })
  async addInvoiceConformity(
    @Body() conformityData: AddInvoiceConformityRequestDto,
    @Req() req: Request,
    @Res() res: Response,
    @Headers() headers: Record<string, string>
  ): Promise<any> {
    const processNumber = DateTimeHelper.generateProcessNumber();
    const requestData = this.extractRequestDataForConformity(req, headers, conformityData);
    let auditLogId: string;
    const errors: AddInvoiceConformityError[] = [];
    const cavaliConformityItems: any[] = [];

    try {
      const cids = conformityData.invoices;

      // Validar formato UUID de los CIDs pero NO devolver error inmediatamente
      const uuidValidationErrors = ValidationUtils.validateUUIDs(cids);
      
      // Agregar errores de UUID a la lista general de errores
      errors.push(...uuidValidationErrors);

      // Filtrar solo los CIDs con formato UUID válido para buscar en la base de datos
      const validCids = cids.filter(cid => ValidationUtils.isValidUUID(cid));
      const uniqueValidCids = [...new Set(validCids)];

      const foundInvoices = uniqueValidCids.length > 0 
        ? await this.invoiceProcessingService.getByCids(uniqueValidCids)
        : [];

      // Solo procesar CIDs válidos para evitar errores duplicados
      for (const cid of conformityData.invoices) {
        // Si el CID ya tiene error de validación UUID, no procesarlo más
        const hasUUIDError = uuidValidationErrors.some(error => error.cid === cid);
        if (hasUUIDError) {
          continue; // Saltar al siguiente CID
        }

        const conformityItem = await this.processInvoiceForConformity(cid, foundInvoices, errors);
        if (conformityItem) {
          cavaliConformityItems.push(conformityItem);
        }
      }

      const { result: cavaliResult, fields: cavaliFields, hasHttpError } = await this.sendConformityToCavali(cavaliConformityItems);

      if (hasHttpError && cavaliConformityItems.length > 0) {
        const httpErrorMessage = cavaliFields.message ?? 'El servicio externo no devolvió una respuesta esperada';
        
        for (const cid of conformityData.invoices) {
          const wasProcessedSuccessfully = cavaliConformityItems.some(item => 
            foundInvoices.some(inv => inv.cid === cid && inv.dataBody?.[0]?.ruc == item.providerRuc)
          );
          if (wasProcessedSuccessfully) {
            const existingError = errors.find(err => err.cid === cid);
            if (!existingError) {
              errors.push({
                cid: cid,
                message: httpErrorMessage
              });
            }
          }
        }
      }

      const auditLogBuilder = this.auditLogService.createLogBuilder()
        .setUser(requestData.userId)
        .setRequest(requestData.route, requestData.method, requestData.ip)
        .setRequestType(RequestType.ADD_INVOICE_CONFORMITY)
        .setProcessFlag(PROCESS_FLAGS.ADD_INVOICE_CONFORMITY)
        .setClientData(headers, requestData.auditBody);

      const baseUrl = this.configService.get<string>('CAVALI_BASE_URL') ?? CAVALI_DEFAULT_URLS.QAE;
      const externalHeaders = {
        'Content-Type': 'application/json',
        'X-API-Key': '[REDACTED]',
        'Authorization': '[REDACTED]',
      };

      const responseData = {
        auditLogId: '',
        invoiceCount: conformityData.invoices.length,
        failedInvoices: errors.length,
        internalSuccess: (cavaliResult?.success ?? false) && !hasHttpError,
        idProceso: cavaliFields.idProceso,
        errors
      };

      const finalLog = await auditLogBuilder
        .setExternalRequest(`${baseUrl}${CAVALI_ENDPOINTS.FACTRACK.ADD_INVOICE_CONFORMITY}`, externalHeaders, conformityData)
        .setExternalResponse(cavaliResult?.status ?? HttpStatus.OK, cavaliResult?.rawResponse ?? {})
        .setFinalResponse(HttpStatus.OK, {
          success: true,
          message: 'Conformidad de facturas procesada exitosamente',
          processNumber,
          ...responseData
        })
        .setCavaliResponse(cavaliFields.idProceso, cavaliFields.resultCode, cavaliFields.message, cavaliFields.statusCode)
        .setLevel(AuditLevel.INFO)
        .setMessage(`Conformidad de facturas procesada. Exitosas: ${cavaliConformityItems.length}, Errores: ${errors.length}`)
        .setMetadata({
          processNumber,
          totalInvoices: conformityData.invoices.length,
          successfulConformities: cavaliConformityItems.length,
          failedConformities: errors.length,
          cavaliIdProceso: cavaliFields.idProceso,
          cavaliResultCode: cavaliFields.resultCode,
          cavaliMessage: cavaliFields.message,
          cavaliStatusCode: cavaliFields.statusCode,
        })
        .save();

      auditLogId = (finalLog as any)._id?.toString() ?? processNumber.toString();
      responseData.auditLogId = auditLogId;

      const successResponse = {
        success: true,
        message: "Conformidad de facturas procesada exitosamente",
        status: 200,
        data: responseData
      };

      return res.status(200).json(successResponse);

    } catch (error) {
      this.logger.error('Error en addInvoiceConformity:', error);
      
      const auditLogBuilder = this.auditLogService.createLogBuilder()
        .setUser(requestData.userId)
        .setRequest(requestData.route, requestData.method, requestData.ip)
        .setRequestType(RequestType.ADD_INVOICE_CONFORMITY)
        .setProcessFlag(PROCESS_FLAGS.ADD_INVOICE_CONFORMITY)
        .setClientData(headers, requestData.auditBody);

      const errorLog = await auditLogBuilder
        .setFinalResponse(HttpStatus.INTERNAL_SERVER_ERROR, {
          success: false,
          message: 'Error interno al procesar conformidad de facturas',
          processNumber,
          error: error.message ?? 'Unknown error',
        })
        .setLevel(AuditLevel.ERROR)
        .setMessage(`Error interno en conformidad de facturas. Número de proceso: ${processNumber}`)
        .setError(error)
        .save();

      auditLogId = (errorLog as any)._id?.toString() ?? processNumber.toString();

      const errorResponse = {
        success: false,
        message: 'Error interno al procesar conformidad de facturas',
        status: 500,
        data: {
          auditLogId,
          invoiceCount: conformityData.invoices.length,
          failedInvoices: conformityData.invoices.length,
          internalSuccess: false,
          idProceso: null,
          errors: []
        }
      };

      return res.status(500).json(errorResponse);
    }
  }

  @Post('redeem')
  @ApiOperation({ 
    summary: 'Procesar redeem de facturas en Cavali',
    description: 'Envía solicitudes de redeem de facturas previamente procesadas a Cavali basándose en CIDs'
  })
  @SwaggerApiResponse({ 
    status: 200, 
    description: 'Redeem de facturas procesado exitosamente',
    schema: {
      example: {
        success: true,
        message: "Redeem de facturas procesado exitosamente",
        status: 200,
        data: {
          auditLogId: "688138b63cd515a28d762023",
          invoiceCount: 2,
          failedInvoices: 1,
          internalSuccess: true,
          idProceso: 4376167,
          errors: [
            {
              cid: "4b3a1125-c23f-4b02-9243-604fdbe780b2",
              message: "El CID 4b3a1125-c23f-4b02-9243-604fdbe780b2 no existe en la base de datos"
            }
          ]
        }
      }
    }
  })
  @SwaggerApiResponse({ 
    status: 400, 
    description: 'Datos de entrada inválidos',
    schema: {
      example: {
        success: false,
        status: 400,
        message: "Datos de entrada inválidos",
        error: {
          type: "Bad Request",
          details: ["invoices debe contener al menos 1 elemento"]
        }
      }
    }
  })
  @SwaggerApiResponse({ 
    status: 500, 
    description: 'Error interno del servidor o error del servicio externo',
    schema: {
      example: {
        success: false,
        message: "Error al procesar redeem de facturas",
        status: 500,
        data: {
          auditLogId: "507f1f77bcf86cd799439011",
          invoiceCount: 2,
          failedInvoices: 2,
          internalSuccess: false,
          idProceso: null,
          errors: [
            {
              cid: "4b3a1125-c23f-4b02-9243-604fdbe780b8",
              message: "El servicio externo no devolvió una respuesta esperada"
            }
          ]
        }
      }
    }
  })
  async redeem(
    @Body() redeemData: RedeemRequestDto,
    @Req() req: Request,
    @Res() res: Response,
    @Headers() headers: Record<string, string>
  ): Promise<any> {
    const processNumber = DateTimeHelper.generateProcessNumber();
    const requestData = this.extractRequestDataForRedeem(req, headers, redeemData);
    let auditLogId: string;
    const errors: RedeemError[] = [];
    const cavaliRedeemItems: any[] = [];

    try {
      const cids = redeemData.invoices;

      // Validar formato UUID de los CIDs pero NO devolver error inmediatamente
      const uuidValidationErrors = ValidationUtils.validateUUIDs(cids);
      
      // Agregar errores de UUID a la lista general de errores
      errors.push(...uuidValidationErrors);

      // Filtrar solo los CIDs con formato UUID válido para buscar en la base de datos
      const validCids = cids.filter(cid => ValidationUtils.isValidUUID(cid));
      const uniqueValidCids = [...new Set(validCids)];

      const foundInvoices = uniqueValidCids.length > 0 
        ? await this.invoiceProcessingService.getByCids(uniqueValidCids)
        : [];

      // Solo procesar CIDs válidos para evitar errores duplicados
      for (const cid of redeemData.invoices) {
        // Si el CID ya tiene error de validación UUID, no procesarlo más
        const hasUUIDError = uuidValidationErrors.some(error => error.cid === cid);
        if (hasUUIDError) {
          continue; // Saltar al siguiente CID
        }

        const redeemItem = await this.processInvoiceForRedeem(cid, foundInvoices, errors);
        if (redeemItem) {
          cavaliRedeemItems.push(redeemItem);
        }
      }

      this.logger.debug(`[REDEEM][PAYLOAD][${JSON.stringify(cavaliRedeemItems)}]`);

      const { result: cavaliResult, fields: cavaliFields, hasHttpError } = await this.sendRedeemToCavali(cavaliRedeemItems);

      if (hasHttpError && cavaliRedeemItems.length > 0) {
        const httpErrorMessage = cavaliFields.message ?? 'El servicio externo no devolvió una respuesta esperada';
        
        for (const cid of redeemData.invoices) {
          const wasProcessedSuccessfully = cavaliRedeemItems.some(item => 
            foundInvoices.some(inv => inv.cid === cid && inv.dataBody?.[0]?.ruc == item.providerRuc)
          );
          if (wasProcessedSuccessfully) {
            const existingError = errors.find(err => err.cid === cid);
            if (!existingError) {
              errors.push({
                cid: cid,
                message: httpErrorMessage
              });
            }
          }
        }
      }

      this.logger.debug(`[REDEEM][RESULT][${JSON.stringify(cavaliResult)}]`);

      await Promise.all(
        foundInvoices.map(async (ipr) => {
          if (cavaliResult?.rawResponse?.body?.processId) {
            await this.invoiceProcessingService.updateProcessId(ipr.processNumber, cavaliResult?.rawResponse?.body?.processId);
          }
          this.logger.log(`Actualizado idProceso ${cavaliResult?.rawResponse?.body?.processId} para processNumber ${ipr.processNumber}`)
        }),
      );

      const auditLogBuilder = this.auditLogService.createLogBuilder()
        .setUser(requestData.userId)
        .setRequest(requestData.route, requestData.method, requestData.ip)
        .setRequestType(RequestType.REDEEM)
        .setProcessFlag(PROCESS_FLAGS.REDEEM)
        .setClientData(headers, requestData.auditBody);

      const baseUrl = this.configService.get<string>('CAVALI_BASE_URL') ?? CAVALI_DEFAULT_URLS.QAE;
      const externalHeaders = {
        'Content-Type': 'application/json',
        'X-API-Key': '[REDACTED]',
        'Authorization': '[REDACTED]',
      };

      const responseData = {
        auditLogId: '',
        invoiceCount: redeemData.invoices.length,
        failedInvoices: errors.length,
        internalSuccess: (cavaliResult?.success ?? false) && !hasHttpError,
        idProceso: cavaliFields.idProceso,
        errors
      };

      const finalLog = await auditLogBuilder
        .setExternalRequest(`${baseUrl}${CAVALI_ENDPOINTS.FACTRACK.REDEEM}`, externalHeaders, redeemData)
        .setExternalResponse(cavaliResult?.status ?? HttpStatus.OK, cavaliResult?.rawResponse ?? {})
        .setFinalResponse(HttpStatus.OK, {
          success: true,
          message: 'Redeem de facturas procesado exitosamente',
          processNumber,
          ...responseData
        })
        .setCavaliResponse(cavaliFields.idProceso, cavaliFields.resultCode, cavaliFields.message, cavaliFields.statusCode)
        .setLevel(AuditLevel.INFO)
        .setMessage(`Redeem de facturas procesado. Exitosos: ${cavaliRedeemItems.length}, Errores: ${errors.length}`)
        .setMetadata({
          processNumber,
          totalInvoices: redeemData.invoices.length,
          successfulRedeems: cavaliRedeemItems.length,
          failedRedeems: errors.length,
          cavaliIdProceso: cavaliFields.idProceso,
          cavaliResultCode: cavaliFields.resultCode,
          cavaliMessage: cavaliFields.message,
          cavaliStatusCode: cavaliFields.statusCode,
        })
        .save();

      auditLogId = (finalLog as any)._id?.toString() ?? processNumber.toString();
      responseData.auditLogId = auditLogId;

      const successResponse = {
        success: true,
        message: "Redeem de facturas procesado exitosamente",
        status: 200,
        data: responseData
      };

      return res.status(200).json(successResponse);

    } catch (error) {
      this.logger.error('Error en redeem:', error);
      
      const auditLogBuilder = this.auditLogService.createLogBuilder()
        .setUser(requestData.userId)
        .setRequest(requestData.route, requestData.method, requestData.ip)
        .setRequestType(RequestType.REDEEM)
        .setProcessFlag(PROCESS_FLAGS.REDEEM)
        .setClientData(headers, requestData.auditBody);

      const errorLog = await auditLogBuilder
        .setFinalResponse(HttpStatus.INTERNAL_SERVER_ERROR, {
          success: false,
          message: 'Error interno al procesar redeem de facturas',
          processNumber,
          error: error.message ?? 'Unknown error',
        })
        .setLevel(AuditLevel.ERROR)
        .setMessage(`Error interno en redeem de facturas. Número de proceso: ${processNumber}`)
        .setError(error)
        .save();

      auditLogId = (errorLog as any)._id?.toString() ?? processNumber.toString();

      const errorResponse = {
        success: false,
        message: 'Error interno al procesar redeem de facturas',
        status: 500,
        data: {
          auditLogId,
          invoiceCount: redeemData.invoices.length,
          failedInvoices: redeemData.invoices.length,
          internalSuccess: false,
          idProceso: null,
          errors: []
        }
      };

      return res.status(500).json(errorResponse);
    }
  }

  @Post('invoice')
  @ApiOperation({ 
    summary: 'Procesar facturas con contenido base64',
    description: 'Procesa facturas XML enviadas en formato base64 con datos adicionales del cliente'
  })
  @SwaggerApiResponse({
    status: 200,
    description: 'Facturas procesadas exitosamente',
    type: InvoiceProcessingResponseDto,
  })
  @SwaggerApiResponse({
    status: 400,
    description: 'Error de validación en los datos de entrada',
  })
  @SwaggerApiResponse({
    status: 500,
    description: 'Error interno del servidor',
  })
  async processInvoicesWithBase64(
    @Body() requestData: ProcessInvoicesRequestDto,
    @Req() req: Request,
    @Res() res: Response,
    @Headers() headers: Record<string, string>
  ): Promise<any> {
    try {
      this.logger.log('Iniciando procesamiento de facturas con base64...');
      
      const requestInfo = {
        userId: CAVALI_USERS.DEFAULT_USER,
        route: req.route?.path ?? req.url,
        method: req.method,
        ip: req.ip ?? req.socket.remoteAddress ?? 'unknown',
        auditBody: {
          totalInvoices: requestData.invoices.length,
          requestedAt: DateTimeHelper.now().toISOString(),
        }
      };

      const result = await this.invoiceService.processInvoicesWithBase64(
        requestData,
        requestInfo.userId,
        requestInfo.route,
        requestInfo.method,
        requestInfo.ip,
        headers,
        requestInfo.auditBody
      );

      this.logger.log('Procesamiento de facturas con base64 completado exitosamente');
      
      return res.status(result.status).json({
        success: result.success,
        message: result.message,
        status: result.status,
        data: {
          totalFiles: result.data.totalFiles,
          successfulFiles: result.data.successfulFiles,
          failedFiles: result.data.failedFiles,
          validationSummary: result.data.validationSummary,
          internalSuccess: result.success,
        }
      });

    } catch (error) {
      this.logger.error('Error en procesamiento de facturas con base64:', error.message);
      
      if (error instanceof ValidationError) {
        return res.status(HttpStatus.BAD_REQUEST).json({
          success: false,
          message: error.message,
          status: HttpStatus.BAD_REQUEST,
          data: {
            totalFiles: 0,
            successfulFiles: 0,
            failedFiles: 0,
            validationSummary: {
              validFiles: 0,
              invalidFiles: 0,
              validationErrors: [{ fileName: 'validation', error: error.message, field: 'request' }],
            },
            internalSuccess: false,
          }
        });
      }

      return res.status(HttpStatus.INTERNAL_SERVER_ERROR).json({
        success: false,
        message: 'Error interno del servidor',
        status: HttpStatus.INTERNAL_SERVER_ERROR,
        data: {
          totalFiles: 0,
          successfulFiles: 0,
          failedFiles: 0,
          validationSummary: {
            validFiles: 0,
            invalidFiles: 0,
            validationErrors: [{ fileName: 'system', error: 'Error interno del servidor', field: 'system' }],
          },
          internalSuccess: false,
        }
      });
    }
  }

  private extractRequestData(req: Request, headers: Record<string, string>, cid?: string) {
    return {
      userId: CAVALI_USERS.DEFAULT_USER,
      route: req.route?.path ?? req.url,
      method: req.method,
      ip: req.ip ?? req.socket.remoteAddress ?? 'unknown',
      auditBody: {
        uploadedFiles: req.files ? (req.files as Express.Multer.File[]).length : 0,
        uploadedAt: DateTimeHelper.now().toISOString(),
        cid: cid
      }
    };
  }

  private extractRequestDataForAdditional(req: Request, headers: Record<string, string>, invoiceData: AddInvoiceInformationDto) {
    return {
      userId: CAVALI_USERS.DEFAULT_USER,
      route: req.route?.path ?? req.url,
      method: req.method,
      ip: req.ip ?? req.socket.remoteAddress ?? 'unknown',
      auditBody: {
        invoiceCount: invoiceData.invoiceInformationAdditionalDetail?.invoiceInformationAdditional?.length ?? 0,
        requestedAt: DateTimeHelper.now().toISOString()
      }
    };
  }

  private extractRequestDataForTransfer(req: Request, headers: Record<string, string>, transferData: TransferAccountantRequestDto) {
    return {
      userId: CAVALI_USERS.DEFAULT_USER,
      route: req.route?.path ?? req.url,
      method: req.method,
      ip: req.ip ?? req.socket.remoteAddress ?? 'unknown',
      auditBody: {
        transferCount: transferData.invoices?.length ?? 0,
        requestedAt: DateTimeHelper.now().toISOString()
      }
    };
  }

  private extractRequestDataForSunatInvoice(req: Request, headers: Record<string, string>, invoiceData: GetSunatInvoiceDto) {
    return {
      userId: CAVALI_USERS.DEFAULT_USER,
      route: req.route?.path ?? req.url,
      method: req.method,
      ip: req.ip ?? req.socket.remoteAddress ?? 'unknown',
      auditBody: {
        invoiceCount: invoiceData.invoiceDetail?.invoice?.length ?? 0,
        invoiceDetail: invoiceData.invoiceDetail
      }
    };
  }

  private extractRequestDataForACV(req: Request, headers: Record<string, string>, acvData: StartACVRequestDto) {
    return {
      userId: CAVALI_USERS.DEFAULT_USER,
      route: req.route?.path ?? req.url,
      method: req.method,
      ip: req.ip ?? req.socket.remoteAddress ?? 'unknown',
      auditBody: {
        invoiceCount: acvData.invoices.length,
        requestedCids: acvData.invoices
      }
    };
  }

  private transformInvoicesToCavaliFormat(invoiceProcessingRecords: InvoiceProcessingDocument[]): { transformedData: any; errors: Array<{cid: string, message: string}> } {
    const invoices: any[] = [];
    const errors: Array<{cid: string, message: string}> = [];

    this.logger.debug(`Transformando ${invoiceProcessingRecords.length} registros`);

    invoiceProcessingRecords.forEach((record, recordIndex) => {
      this.logger.debug(`Procesando registro ${recordIndex + 1}/${invoiceProcessingRecords.length} con CID: ${record.cid}`);
      
      let dataBodyItems: any[] = [];
      let hasErrors = false;
      
      if (record.dataXML) {
        if (Array.isArray(record.dataXML)) {
          dataBodyItems = record.dataXML;
          this.logger.debug(`dataBody es array con ${dataBodyItems.length} elementos`);
        } else if (typeof record.dataXML === 'string') {
          try {
            dataBodyItems = JSON.parse(record.dataXML);
            this.logger.debug(`dataBody parseado como JSON con ${dataBodyItems.length} elementos`);
          } catch (error) {
            errors.push({
              cid: record.cid,
              message: `Error al parsear dataBody para CID ${record.cid}: ${error.message}`
            });
            hasErrors = true;
          }
        }
      }

      if (hasErrors) {
        return;
      }

      if (!Array.isArray(dataBodyItems) || dataBodyItems.length === 0) {
        errors.push({
          cid: record.cid,
          message: `No se encontraron datos válidos en dataBody para CID ${record.cid}`
        });
        return;
      }

      this.logger.debug(`Procesando ${dataBodyItems.length} elementos de dataBody para CID ${record.cid}`);

      dataBodyItems.forEach((dataBodyItem: any, index: number) => {
        const providerRuc = parseInt(dataBodyItem.ruc_supplier);
        const codeArr = (dataBodyItem.number as string).split('-');
        
        if (!providerRuc || providerRuc === 0) {
          errors.push({
            cid: record.cid,
            message: `RUC inválido o faltante en dataBody[${index}] para CID ${record.cid}`
          });
          return;
        }
        
        if (!codeArr || codeArr.length < 2) {
          errors.push({
            cid: record.cid,
            message: `Serie faltante en dataBody[${index}] para CID ${record.cid}`
          });
          return;
        }

        invoices.push({
          providerRuc,
          series: codeArr[0],
          numeration: parseInt(codeArr[1]),
          invoiceType: '01'
        });
      });
    });

    this.logger.debug(`Transformación completada. Facturas válidas: ${invoices.length}, Errores: ${errors.length}`);

    return {
      transformedData: {
        invoiceDetail: {
          invoice: invoices
        }
      },
      errors
    };
  }

  private extractRequestDataForCavali(req: Request, headers: Record<string, string>, processNumber: number) {
    return {
      userId: CAVALI_USERS.DEFAULT_USER,
      route: req.route?.path ?? req.url,
      method: req.method,
      ip: req.ip ?? req.socket.remoteAddress ?? 'unknown',
      auditLogId: processNumber.toString(),
      cid: undefined
    };
  }

  private extractRequestDataForProcess(req: Request, headers: Record<string, string>, processData: GetProcessRequestDto) {
    const requestedProcessId = processData?.ProcessFilter?.idProcess ?? 0;
    
    return {
      userId: CAVALI_USERS.DEFAULT_USER,
      route: req.route?.path ?? req.url,
      method: req.method,
      ip: req.ip ?? req.socket.remoteAddress ?? 'unknown',
      auditBody: {
        requestedProcessId,
        requestedAt: DateTimeHelper.now().toISOString()
      }
    };
  }

  private extractRequestDataForConformity(req: Request, headers: Record<string, string>, conformityData: AddInvoiceConformityRequestDto) {
    return {
      userId: CAVALI_USERS.DEFAULT_USER,
      route: req.route?.path ?? req.url,
      method: req.method,
      ip: req.ip ?? req.socket.remoteAddress ?? 'unknown',
      auditBody: {
        conformityCount: conformityData.invoices?.length ?? 0,
        requestedAt: DateTimeHelper.now().toISOString()
      }
    };
  }

  private extractRequestDataForRedeem(req: Request, headers: Record<string, string>, redeemData: RedeemRequestDto) {
    return {
      userId: CAVALI_USERS.DEFAULT_USER,
      route: req.route?.path ?? req.url,
      method: req.method,
      ip: req.ip ?? req.socket.remoteAddress ?? 'unknown',
      auditBody: {
        redeemCount: redeemData.invoices?.length ?? 0,
        requestedAt: DateTimeHelper.now().toISOString()
      }
    };
  }

  private async processInvoiceForConformity(
    cid: string, 
    foundInvoices: any[], 
    errors: AddInvoiceConformityError[]
  ): Promise<any> {
    const foundInvoice = foundInvoices.find(inv => inv.cid === cid);
    
    if (!foundInvoice) {
      errors.push({
        cid: cid,
        message: `El CID ${cid} no existe en la base de datos`
      });
      return null;
    }

    try {
      const invoiceData = foundInvoice.dataBody?.[0];

      if (!invoiceData) {
        errors.push({
          cid: cid,
          message: `No se encontraron datos de factura para el CID ${cid}`
        });
        return null;
      }

      if (!invoiceData?.ruc || !invoiceData?.serie || !invoiceData?.number) {
        errors.push({
          cid: cid,
          message: `Datos incompletos de factura para el CID ${cid}`
        });
        return null;
      }

      return {
        providerRuc: parseInt(invoiceData.ruc),
        series: invoiceData.serie,
        numeration: parseInt(invoiceData.number),
        invoiceType: "01",
        conformityType: 0
      };

    } catch (processingError) {
      this.logger.error(`Error procesando CID ${cid}:`, processingError);
      errors.push({
        cid: cid,
        message: `Error interno al procesar el CID ${cid}`
      });
      return null;
    }
  }

  private async processInvoiceForRedeem(
    cid: string, 
    foundInvoices: any[], 
    errors: RedeemError[]
  ): Promise<any> {
    const foundInvoice = foundInvoices.find(inv => inv.cid === cid);
    
    if (!foundInvoice) {
      errors.push({
        cid: cid,
        message: `El CID ${cid} no existe en la base de datos`
      });
      return null;
    }

    try {
      const invoiceData = foundInvoice.dataXML?.[0];

      if (!invoiceData) {
        errors.push({
          cid: cid,
          message: `No se encontraron datos de factura para el CID ${cid}`
        });
        return null;
      }

      if (!invoiceData?.ruc_supplier || !invoiceData?.number) {
        errors.push({
          cid: cid,
          message: `Datos incompletos de factura para el CID ${cid}`
        });
        return null;
      }

      const codeArr = (invoiceData.number as string).split('-');

      if (!codeArr || codeArr.length !== 2) {
        errors.push({
          cid: cid,
          message: `Datos incompletos de factura para el CID ${cid}`
        });
        return null;
      }

      return {
        providerRuc: parseInt(invoiceData.ruc_supplier),
        series: codeArr[0],
        numeration: parseInt(codeArr[1]),
        invoiceType: "01",
        paymentDetail: {
          payment: [
            {
              effectiveDatePayment: moment().tz('America/Lima').format('DD/MM/YYYY'),
            }
          ]
        },
      };

    } catch (processingError) {
      this.logger.error(`Error procesando CID ${cid}:`, processingError);
      errors.push({
        cid: cid,
        message: `Error interno al procesar el CID ${cid}`
      });
      return null;
    }
  }

  private async sendConformityToCavali(cavaliConformityItems: any[]): Promise<{ result: any; fields: any; hasHttpError: boolean }> {
    let cavaliResult = null;
    let cavaliFields = this.createDefaultCavaliErrorFields();
    let hasHttpError = false;

    if (cavaliConformityItems.length > 0) {
      try {
        const loginResponse = await this.cavaliService.login();
        const accessToken = loginResponse.data.access_token;
        
        const cavaliPayload: CavaliAddInvoiceConformityDto = {
          invoiceDetail: {
            invoice: cavaliConformityItems
          }
        };

        cavaliResult = await this.cavaliService.addInvoiceConformityMock(cavaliPayload, accessToken);
        cavaliFields = this.extractCavaliFieldsFromRaw(cavaliResult.rawResponse, cavaliResult.status);
        
        if (cavaliResult.status && (cavaliResult.status < 200 || cavaliResult.status >= 300)) {
          hasHttpError = true;
          this.logger.warn(`El servicio externo retornó código de estado HTTP ${cavaliResult.status} que será tratado como error`);
        }
        
      } catch (cavaliError) {
        this.logger.error('Error comunicándose con el servicio externo:', cavaliError);
        cavaliFields = this.extractCavaliFieldsFromRaw(cavaliError.response?.data, cavaliError.response?.status);
        hasHttpError = true;
      }
    }

    return { result: cavaliResult, fields: cavaliFields, hasHttpError };
  }

  private async sendRedeemToCavali(cavaliRedeemItems: any[]): Promise<{ result: any; fields: any; hasHttpError: boolean }> {
    let cavaliResult = null;
    let cavaliFields = this.createDefaultCavaliErrorFields();
    let hasHttpError = false;

    if (cavaliRedeemItems.length > 0) {
      try {
        const loginResponse = await this.cavaliService.login();
        const accessToken = loginResponse.data.access_token;
        
        const cavaliPayload: CavaliRedeemDto = {
          invoice: cavaliRedeemItems
        };

        cavaliResult = await this.cavaliService.redeem(cavaliPayload, accessToken);
        cavaliFields = this.extractCavaliFieldsFromRaw(cavaliResult.rawResponse, cavaliResult.status);
        
        if (cavaliResult.status && (cavaliResult.status < 200 || cavaliResult.status >= 300)) {
          hasHttpError = true;
          this.logger.warn(`El servicio externo retornó código de estado HTTP ${cavaliResult.status} que será tratado como error`);
        }
        
      } catch (cavaliError) {
        this.logger.error('Error comunicándose con el servicio externo:', cavaliError);
        cavaliFields = this.extractCavaliFieldsFromRaw(cavaliError.response?.data, cavaliError.response?.status);
        hasHttpError = true;
      }
    }

    return { result: cavaliResult, fields: cavaliFields, hasHttpError };
  }

  private async saveInvoiceAdditionalInformation(
    userId: string,
    auditLogId: string,
    invoiceData: AddInvoiceInformationDto,
    cavaliFields: CavaliResponseFields,
    status: 'valid' | 'invalid',
    errorMessage?: string,
  ) {
    try {
      const invoices = invoiceData.invoiceInformationAdditionalDetail?.invoiceInformationAdditional?.map(invoice => ({
        invoiceUniqueId: `${invoice.invoiceCode.providerRuc}-${invoice.invoiceCode.series}-${invoice.invoiceCode.numeration}`,
        providerRuc: invoice.invoiceCode.providerRuc,
        series: invoice.invoiceCode.series,
        numeration: invoice.invoiceCode.numeration,
        authorizationNumber: invoice.invoiceCode.authorizationNumber,
        invoiceType: invoice.invoiceCode.invoiceType,
        department: invoice.department ?? '',
        province: invoice.province ?? '',
        district: invoice.district ?? '',
        addressSupplier: invoice.addressSupplier ?? '',
        acqDepartment: '',
        acqProvince: '',
        acqDistrict: '',
        addressAcquirer: '',
        expirationDate: invoice.expirationDate ?? '',
        deliverDateAcq: invoice.deliverDateAcq ?? '',
        aceptedDate: '',
        paymentDate: invoice.paymentDate ?? '',
        typePayment: invoice.typePayment ?? 0,
        numberQuota: invoice.numberQuota ?? 0,
        netAmount: invoice.netAmount ?? 0,
        otherOne: '',
        otherTwo: '',
        additionalFieldOne: invoice.additionalFieldOne,
        additionalFieldTwo: undefined,
        paymentDetail: {
          payment: []
        },
        validationStatus: status,
        validationErrors: errorMessage ? [errorMessage] : undefined,
        originalInvoiceId: undefined,
        originalProcessNumber: undefined,
      })) ?? [];

      const savedRecord = await this.invoiceAdditionalInformationService.createInvoiceAdditionalInformation({
        userId,
        auditLogId,
        invoices,
        integrationVersion: '1.0',
        requestOrigin: 'api',
      });

      const recordId = (savedRecord as any)._id?.toString() ?? auditLogId;

      await this.invoiceAdditionalInformationService.updateCavaliIntegration(
        recordId,
        {
          attempted: true,
          success: status === 'valid',
          attemptedAt: DateTimeHelper.now().toDate(),
          completedAt: DateTimeHelper.now().toDate(),
          cavaliProcessId: cavaliFields.idProceso,
          cavaliResultCode: cavaliFields.resultCode,
          cavaliMessage: cavaliFields.message,
          errorMessage: errorMessage,
        }
      );

      this.logger.log(`Información adicional de facturas guardada en colección: ${invoices.length} facturas, estado: ${status}`);
    } catch (saveError) {
      this.logger.error('Error al guardar información adicional de facturas:', saveError);
    }
  }

  /**
   * Método genérico para validar UUIDs y crear respuesta de validación
   */
  private async handleUUIDValidationResponse<T extends { cid: string; message: string }>(
    validationConfig: {
      cids: string[];
      requestData: any;
      headers: Record<string, string>;
      requestType: RequestType;
      processFlag: ProcessFlag;
      processNumber: string;
      serviceName: string;
    },
    res: Response
  ): Promise<Response | null> {
    const { cids, requestData, headers, requestType, processFlag, processNumber, serviceName } = validationConfig;
    const validationErrors = ValidationUtils.validateUUIDs(cids);
    
    if (validationErrors.length === 0) {
      return null; // No hay errores, continuar con el flujo normal
    }

    const auditLogBuilder = this.auditLogService.createLogBuilder()
      .setUser(requestData.userId)
      .setRequest(requestData.route, requestData.method, requestData.ip)
      .setRequestType(requestType)
      .setProcessFlag(processFlag)
      .setClientData(headers, requestData.auditBody);

    const responseMessage = `${serviceName} ${VALIDATION_RESPONSE_CONSTANTS.MESSAGES.VALIDATION_SUCCESS}`;
    
    const validationLog = await auditLogBuilder
      .setFinalResponse(HttpStatus.OK, {
        success: true,
        message: responseMessage,
        processNumber,
        invoiceCount: cids.length,
        failedInvoices: validationErrors.length,
        internalSuccess: VALIDATION_RESPONSE_CONSTANTS.MESSAGES.INTERNAL_SUCCESS,
        idProceso: VALIDATION_RESPONSE_CONSTANTS.DEFAULT_PROCESS_ID,
        errors: validationErrors
      })
      .setLevel(AuditLevel.INFO)
      .setMessage(`${serviceName} ${VALIDATION_AUDIT_CONSTANTS.VALIDATION_LOG_MESSAGE} ${validationErrors.length}`)
      .setMetadata({
        processNumber,
        totalInvoices: cids.length,
        failedInvoices: validationErrors.length,
        validationErrors: validationErrors
      })
      .save();

    const auditLogId = (validationLog as any)._id?.toString() ?? processNumber.toString();

    const validationResponse = {
      success: true,
      message: responseMessage,
      status: 200,
      data: {
        auditLogId,
        invoiceCount: cids.length,
        failedInvoices: validationErrors.length,
        internalSuccess: VALIDATION_RESPONSE_CONSTANTS.MESSAGES.INTERNAL_SUCCESS,
        idProceso: VALIDATION_RESPONSE_CONSTANTS.DEFAULT_PROCESS_ID,
        errors: validationErrors
      }
    };

    return res.status(200).json(validationResponse);
  }
}

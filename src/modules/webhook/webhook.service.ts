import { Injectable, Logger } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';
import { AuditLogService } from '../../services/audit-log.service';
import { WebhookRetryService } from '../../services/webhook-retry.service';
import { WebhookConfigService } from '../../services/webhook-config.service';
import { CavaliErrorsService } from '../../services/cavali-errors.service';
import { AuditLevel, RequestType } from '../../dto/audit-log.dto';
import { ValidationError, ApiError } from '../../common/errors';
import { HttpStatusCode } from '../../common/http-status-codes';
import { DateTimeHelper, WEBHOOK_TYPES, WEBHOOK_SOURCES, WEBHOOK_MESSAGES, WEBHOOK_PROCESSING, WEBHOOK_HEADERS } from '../../common/constants';
import { PROCESS_FLAGS } from '../../common/constants/process-flags.constants';
import { 
  WebhookResponse, 
  WebhookRequestData, 
  WebhookPayloadMetadata,
  WebhookValidationResult,
  WebhookProcessingMetadata,
  WebhookIncomingData
} from '../../interfaces/webhook.interface';
import { InvoiceService } from '../cavali/services/invoice.service';
import { InvoiceProcessingService } from '@/services/invoice-processing.service';
import { BusinessFinderService } from '../../services/business-finder.service';
import { extractUbigeoCodes } from '../../common/utils/extract-ubigeo-codes.util';
import { CavaliService } from '../cavali/cavali.service';
import { InvoiceInformationAdditionalDto, InvoiceTypeEnum } from '../cavali/dto/add-invoice-information.dto';
import { ConfigService } from '@nestjs/config';
import { InvoiceFactor } from '../../common/interfaces/invoice-factor.interface';
import { CAVALI_USERS } from '../cavali/constants';

@Injectable()
export class WebhookService {
  private readonly logger = new Logger(WebhookService.name);

  constructor(
    private readonly auditLogService: AuditLogService,
    private readonly webhookRetryService: WebhookRetryService,
    private readonly webhookConfigService: WebhookConfigService,
    private readonly httpService: HttpService,
    private readonly cavaliErrorsService: CavaliErrorsService,
    private readonly cavaliService: CavaliService,
    private readonly invoiceProcessingService: InvoiceProcessingService,
    private readonly invoiceService: InvoiceService,
    private readonly businessFinderService: BusinessFinderService,
    private readonly configService: ConfigService,
  ) {}

  async logWebhookRequest(requestData: WebhookRequestData): Promise<string> {
    this.logger.log(`Registrando webhook: ${requestData.method} ${requestData.endpoint} desde ${requestData.sourceIp}`);
    
    try {
      const payloadMetadata = this.analyzePayload(requestData);
      const webhookType = this.detectWebhookType(requestData);
      const sourceApplication = this.detectSourceApplication(requestData);

      const auditBuilder = this.auditLogService
        .createLogBuilder()
        .setUser('webhook-system')
        .setRequest(requestData.endpoint, requestData.method, requestData.sourceIp)
        .setRequestType(RequestType.WEBHOOK)
        .setProcessFlag(PROCESS_FLAGS.WEBHOOK_PROCESSING)
        .setClientData(this.sanitizeHeaders(requestData.headers), requestData.body)
        .setLevel(AuditLevel.INFO)
        .setMessage(`Webhook recibido: ${webhookType} desde ${sourceApplication}`)
        .setMetadata({
          webhookType,
          sourceApplication,
          payloadMetadata,
          url: requestData.url,
          query: requestData.query,
          userAgent: requestData.userAgent,
          receivedAt: requestData.timestamp ?? DateTimeHelper.now().toISOString(),
        })
        .setFinalResponse(HttpStatusCode.OK, {
          success: true,
          message: 'Webhook recibido exitosamente',
          data: {
            webhookType,
            sourceApplication,
            receivedAt: DateTimeHelper.now().toISOString(),
          },
        });

      const savedLog = await auditBuilder.save();
      const auditLogId = (savedLog as any)._id?.toString() ?? DateTimeHelper.generateProcessNumber().toString();
      
      this.logger.log(`Webhook registrado exitosamente: ID ${auditLogId}, Tipo: ${webhookType}`);
      return auditLogId;
    } catch (error) {
      this.logger.error('Error al registrar webhook', error);
      throw new ApiError(
        WEBHOOK_MESSAGES.REGISTRATION_ERROR,
        HttpStatusCode.INTERNAL_SERVER_ERROR,
        error
      );
    }
  }

  async updateWebhookLog(logId: string, status: string, response?: any, error?: any): Promise<void> {
    try {
      const existingLog = await this.auditLogService.findById(logId);
      if (!existingLog) {
        this.logger.warn(`Webhook audit log no encontrado: ${logId}`);
        return;
      }

      const updateData: any = {
        level: status === 'error' ? AuditLevel.ERROR : AuditLevel.INFO,
        message: status === 'error' 
          ? `Webhook procesado con error: ${error?.message ?? 'Unknown error'}`
          : 'Webhook procesado exitosamente',
      };

      if (response) {
        updateData.finalResponse = JSON.stringify({
          success: status !== 'error',
          status: status === 'error' ? HttpStatusCode.INTERNAL_SERVER_ERROR : HttpStatusCode.OK,
          data: response,
          processedAt: DateTimeHelper.now().toISOString(),
        });
      }

      if (error) {
        updateData.error = {
          name: error.name ?? 'WebhookError',
          message: error.message ?? 'Unknown webhook processing error',
          stack: error.stack,
          code: error.code,
        };
      }

      await this.auditLogService.updateAuditLog(logId, updateData);
      this.logger.debug(`Webhook audit log actualizado: ${logId} - Status: ${status}`);
    } catch (updateError) {
      this.logger.error(`Error al actualizar webhook audit log ${logId}`, updateError);
    }
  }

  async getWebhookLogs(
    limit = 50, 
    skip = 0, 
    filters?: {
      status?: string;
      webhookType?: string;
      sourceIp?: string;
      dateFrom?: Date;
      dateTo?: Date;
    }
  ) {
    const page = Math.floor(skip / limit) + 1;
    
    const queryFilters: any = {
      requestType: 'webhook',
      page,
      limit,
    };

    if (filters?.sourceIp) {
      queryFilters.userId = filters.sourceIp; // Using userId field to store IP for webhooks
    }

    if (filters?.status) {
      queryFilters.level = filters.status === 'error' ? 'error' : 'info';
    }

    if (filters?.dateFrom) {
      queryFilters.startDate = filters.dateFrom.toISOString();
    }

    if (filters?.dateTo) {
      queryFilters.endDate = filters.dateTo.toISOString();
    }

    return await this.auditLogService.findAuditLogs(queryFilters);
  }

  async processWebhookData(data: WebhookIncomingData, logId?: string): Promise<WebhookResponse> {
    const startTime = DateTimeHelper.now().toDate();
    this.logger.log(`Iniciando procesamiento de webhook${logId ? ` (ID: ${logId})` : ''}`);
    
    if (!data) {
      throw new ValidationError(WEBHOOK_MESSAGES.VALIDATION_ERROR);
    }

    try {
      await this.updateWebhookLog(logId, 'processing');

      const validationResult = this.validateWebhookData(data);
      const processingMetadata = this.generateProcessingMetadata(data, startTime);
      
      const processedData = {
        originalData: data,
        processedAt: DateTimeHelper.now().toDate(),
        status: 'processed',
        validation: validationResult,
        metadata: processingMetadata,
        summary: this.generateDataSummary(data),
      };

      if (logId) {
        await this.updateWebhookLog(logId, validationResult.isValid ? 'processed' : 'error', processedData);
      }

      this.logger.log(`Webhook procesado exitosamente${logId ? ` (ID: ${logId})` : ''}`);
      
      return {
        success: true,
        data: processedData,
        status: HttpStatusCode.OK,
        message: WEBHOOK_MESSAGES.PROCESSING_SUCCESS,
        metadata: processingMetadata,
      };
    } catch (error) {
      this.logger.error('Error al procesar webhook', error);
      
      if (logId) {
        await this.updateWebhookLog(logId, 'error', null, error);
      }
      
      throw new ApiError(
        error.message ?? 'Error al procesar datos de webhook',
        HttpStatusCode.INTERNAL_SERVER_ERROR,
        error
      );
    }
  }

  async processWebhookWithRetry(
    data: WebhookIncomingData, 
    targetEndpoint?: string,
    logId?: string,
    maxRetries?: number,
    targetMethod?: string,
    configHeaders?: Record<string, any>
  ): Promise<WebhookResponse> {
    const startTime = DateTimeHelper.now().toDate();
    this.logger.log(`Iniciando procesamiento de webhook con reintentos${logId ? ` (ID: ${logId})` : ''}`);
    
    if (!data) {
      throw new ValidationError(WEBHOOK_MESSAGES.VALIDATION_ERROR);
    }

    try {
      await this.updateWebhookLog(logId, 'processing');

      const validationResult = this.validateWebhookData(data);
      const processingMetadata = this.generateProcessingMetadata(data, startTime);
      
      const processedData = {
        originalData: data,
        processedAt: DateTimeHelper.now().toDate(),
        status: 'processed',
        validation: validationResult,
        metadata: processingMetadata,
        summary: this.generateDataSummary(data),
      };

      if (logId) {
        await this.updateWebhookLog(logId, validationResult.isValid ? 'processed' : 'error', processedData);
      }

      const webhookType = this.detectWebhookType({
        endpoint: targetEndpoint ?? '',
        method: 'POST',
        url: targetEndpoint ?? '',
        headers: data.headers ?? {},
        body: data.body,
        query: {},
        sourceIp: data.metadata?.ip ?? 'unknown',
        userAgent: data.metadata?.userAgent ?? 'unknown',
        timestamp: startTime,
      });



      let targetEndpointResponse;
      let targetEndpointError = null;
      let isSuccessfulResponse = false;

      try { 

        // Validar si hay targetEndpoint configurado
        if (!targetEndpoint) {
          this.logger.warn(`No target endpoint configured - webhook will be processed but no external call will be made`);
          targetEndpointResponse = {
            status: 200,
            statusText: 'No Target Endpoint',
            data: { message: 'Webhook processed successfully but no target endpoint configured' },
            headers: {},
            error: null,
            timestamp: DateTimeHelper.now().toISOString(),
            success: true,
            statusCode: 200,
            responseBody: { message: 'No target endpoint configured' },
            responseHeaders: {},
            requestBody: {},
          };
          isSuccessfulResponse = true;
        } else {
          // Continuar con el procesamiento normal
          const invoiceRecieveResult = data.body.MENSAJEREQ.INTEGREQ.DETALLE.DATOS.invoiceTrackingRequest.invoice;
          const actionCode = data.body.MENSAJEREQ.INTEGREQ.CABECERA.actionCode;
          const idProceso = Number(data.body.MENSAJEREQ.INTEGREQ.CABECERA.processDetail.idProcess);

          const actionsCodes = {
            "04002": {
              stepInternal: 1,
              step: "REGISTER_INVOICE",
              statusPending: 'PENDING',
              statusSuccess: 'REGISTERED',
              statusWithError: 'REGISTERED_ERRORS',
            },

            "04003": {
              stepInternal: 2,
              step: "REGISTRO_DETALLE_INVOICE",
              statusPending: 'PENDING',
              statusSuccess: 'REGISTERED',
              statusWithError: 'REGISTERED_ERRORS',
            },

            "04006": {
              stepInternal: 3,
              step: "VALIDACION_INVOICE",
              statusPending: 'PENDING',
              statusSuccess: 'NOTED', // verificar
              statusWithError: 'REGISTERED_ERRORS',
            },
            "04010":{
              stepInternal: 5,
              step: "CONFIRMADO_INVOICE",
              statusPending: 'PENDING',
              statusSuccess: 'CONFIRMED', // confirmar
              statusWithError: 'REGISTERED_ERRORS',
            },
            "04005": {
              stepInternal: 6,
              step: "TRANSFERIDO_INVOICE",
              statusPending: 'PENDING',
              statusSuccess: 'TRANSFERED',
              statusWithError: 'REGISTERED_ERRORS',
            },
            "04007": {
              stepInternal: 7,
              step: "VALIDACION_INVOICE",
              statusPending: 'VALIDACION_INVOICE_PENDIENTE',
              statusSuccess : 'PAID',
              statusWithError: 'REGISTERED_ERRORS',
            }
          };

          if (!actionsCodes[actionCode]) {
            this.logger.warn(`Unknown action code: ${actionCode}`);
            throw new Error(`WEBHOOK_MESSAGES.UNKNOWN_ACTION_CODE: ${actionCode}`);
          }

          for await (const result of invoiceRecieveResult) {

            const resultCode = result.resultCode;

            this.logger.debug(`Processing invoice result code: ${idProceso} - ${resultCode}`);
            const invoice = await this.invoiceProcessingService.findByIdProceso(idProceso);

            if (!invoice) {
              const errorsMessages = [];

              if (result.resultCode !== '0000') {
                const errorDetails = await this.cavaliErrorsService.findByCode(resultCode);

                if (errorDetails?.errorMessage) {
                  errorsMessages.push(errorDetails.errorMessage);
                } else {
                  errorsMessages.push('Unknown error occurred');
                }
              }

              const dataTarget = {
                status: actionsCodes[actionCode]?.statusSuccess ?? 'UNKNOWN',
                errors: errorsMessages,
                serie: result.series,
                number: result.numeration.toString(),
                supplier_ruc: result.providerRuc,
              };

              const invoiceFactor = await this.getInvoice(result.numeration.toString(), result.series, result.providerRuc);

              if (!invoiceFactor) {
                this.logger.warn(`Invoice not found in Factor system for series ${result.series}, number ${result.numeration}, supplier RUC ${result.providerRuc}`);
                continue;
              }

              const requestInfo = {
                userId: CAVALI_USERS.DEFAULT_USER,
                route: 'hook',
                method: 'POST',
                ip: 'unknown',
                auditBody: {
                  totalInvoices: 1,
                  requestedAt: DateTimeHelper.now().toISOString(),
                }
              };

              await this.invoiceService.processInvoicesWithBase64(
                { invoices: [invoiceFactor] },
                requestInfo.userId,
                requestInfo.route,
                requestInfo.method,
                requestInfo.ip,
                null,
                requestInfo.auditBody,
                true,
              );

              const invoiceProcesing = await this.invoiceProcessingService.getByCid(invoiceFactor.data.cid);

              if (!invoiceProcesing) {
                this.logger.warn(`Invoice processing record not found for CID ${invoiceFactor.data.cid}`);
                continue;
              }

              await this.invoiceProcessingService.updateProcessId(invoiceProcesing.processNumber, idProceso);

              targetEndpointResponse = await this.callTargetEndpoint(targetEndpoint, targetMethod, configHeaders, dataTarget);

              // throw new Error(`WEBHOOK_MESSAGES.INVOICE_NOT_FOUND: ${idProceso}`)
              continue;
            }

            this.logger.debug(`Invoice found: ${JSON.stringify(invoice)}`);

            this.logger.debug(`**************Processing invoice with result code: ${resultCode}*************`);

            if (resultCode !== '0000') {
              this.logger.warn(`Invoice result code indicates error: ${resultCode}`);

              const errorDetails = await this.cavaliErrorsService.findByCode(resultCode);

              this.logger.debug(`Error details found: ${JSON.stringify(errorDetails)}`);

              if (!errorDetails){
                  this.logger.log(`Error details found: ${JSON.stringify(errorDetails)}`);

                  throw new ApiError(
                    'WEBHOOK_MESSAGES.ERROR_DETAILS_NOT_FOUND',
                    HttpStatusCode.INTERNAL_SERVER_ERROR,
                    new Error(`No error details found for code: ${resultCode}`)
                  );
              } 

              const errorMessage = errorDetails.errorMessage ?? 'Unknown error occurred';

              this.logger.debug(`*************Processing invoice with error code: ${resultCode} - Error message: ${errorMessage}*************`);
              const dataToTargetEndpoint = {
                cid: invoice.cid,
                status: actionsCodes[actionCode]?.statusSuccess ?? 'UNKNOWN',
                errors: [errorMessage]
              };
              this.logger.log(`Processing invoice with error code: ${resultCode} - Data to target endpoint: ${JSON.stringify(dataToTargetEndpoint)}`);

              targetEndpointResponse = await this.callTargetEndpoint(targetEndpoint, targetMethod, configHeaders, dataToTargetEndpoint);

            }else{

              const invoiceInfo = invoice.invoices.find((inv) => inv.invoiceNumeration === result.numeration.toString() && inv.invoiceSeries === result.series && inv.supplierRuc === result.providerRuc && inv.clientRuc === result.acqRuc);
              
              this.logger.debug(`*************Processing invoice with error code: ${resultCode}*************`);
              const dataToTargetEndpoint = {
                cid: invoiceInfo?.cid || invoice.cid,
                status: actionsCodes[actionCode]?.statusSuccess ?? 'UNKNOWN',
                errors: []
              };
              this.logger.log(`Invoice processed successfully with code: ${resultCode}`);
              this.logger.log(`Data to target endpoint: ${JSON.stringify(dataToTargetEndpoint)}`);

              if (actionCode !== '04002') {
                targetEndpointResponse = await this.callTargetEndpoint(targetEndpoint, targetMethod, configHeaders, dataToTargetEndpoint);

                this.logger.log(`Target endpoint response: ${JSON.stringify(targetEndpointResponse)}`);
              } else {
                targetEndpointResponse = {
                  status: 1,
                  statusText: 'Skipped for action code 04002',
                  data: null,
                  headers: {},
                  requestHeaders: {},
                  error: null,
                  timestamp: DateTimeHelper.now().toISOString(),
                  success: true,
                };
                this.logger.log(`Skipping target endpoint call for action code 04002`);
              }
            }

            /*
              * Validacion necesita datos adicionales
            */

            if (actionCode === '04002') {
              this.logger.log(`Processing additional invoice information for process ID: ${invoice.processNumber}`);
              try {
                const invoiceInformationAdditional = await Promise.all(
                  invoice.dataXML.map(async (xml, i) => {
                    const { paydate: paymentDate, netAmount, ubigeo: debtorUbigeo, address: debtorAddress } = invoice.dataBody[i];

                    let supplierUbigeoCode: string|null = xml?.ubigeo_supplier;
                    let clientUbigeoCode: string|null = xml?.ubigeo_client || debtorUbigeo;
                    const addressAcquirer = xml?.address_client || debtorAddress;

                    if (!supplierUbigeoCode) {
                      const supplierData = await this.businessFinderService.findBusinessByRuc([xml.ruc_supplier]);

                      if (!supplierData || supplierData.length === 0 || supplierData.some((b) => !b.ubigeo)) {
                        this.logger.warn(`Not found ubigeo for supplier with RUC ${xml.ruc_supplier}`);
                      } else {
                        supplierUbigeoCode = supplierData[0].ubigeo;
                      }
                    }

                    if (!clientUbigeoCode) {
                      const clientData = await this.businessFinderService.findBusinessByRuc([xml.ruc]);

                      if (!clientData || clientData.length === 0 || clientData.some((b) => !b.ubigeo)) {
                        this.logger.warn(`Not found ubigeo for client with RUC ${xml.ruc_supplier}`);
                      } else {
                        clientUbigeoCode = clientData[0].ubigeo;
                      }
                    }

                    const { department, province, district } = extractUbigeoCodes(supplierUbigeoCode);
                    const { department: acqDepartment, province: acqProvince, district: acqDistrict } = extractUbigeoCodes(clientUbigeoCode);

                    const codeArr = (xml.number as string).split('-');

                    const payload: InvoiceInformationAdditionalDto = {
                      invoiceCode: {
                        providerRuc: parseInt(xml.ruc_supplier) || 0,
                        series: codeArr[0],
                        numeration: parseInt(codeArr[codeArr.length - 1]) || 0,
                        invoiceType: InvoiceTypeEnum.COMMERCIAL_INVOICE,
                      },
                      department,
                      province,
                      district,
                      acqDepartment,
                      acqProvince,
                      acqDistrict,
                      paymentDate,
                      netAmount,
                      typePayment: 0,
                      addressAcquirer,
                    };

                    Object.keys(payload).forEach((key) => {
                      if ( payload[key] === null || payload[key] === undefined || (typeof payload[key] === 'string' && payload[key]?.trim() === '')) {
                        delete payload[key];
                      }
                    });

                    return payload;
                  }),
                );

                const payloadInvoiceInformationAdditional = {
                  invoiceInformationAdditionalDetail: {
                    invoiceInformationAdditional
                  }
                };

                const loginPayload = await this.cavaliService.login();

                if (!loginPayload.success || !loginPayload.data?.access_token) {
                  this.logger.warn(`Login is not working`);
                }

                const response: any = await this.cavaliService.addInvoiceInformation(payloadInvoiceInformationAdditional, loginPayload.data?.access_token);

                this.logger.warn(`[RESPONSE][CAVALI][ADDITIONAL_INFORMATION][${JSON.stringify(response.data)}]`);

                await this.invoiceProcessingService.updateProcessId(invoice.processNumber, response.data.response.idProceso);
              } catch (error) {
                this.logger.error(`An error occurred while sending additional data in Cavali`, error);
              }

            }

            /*
              * Fin Validacion datos adicionales
            */

          }

        } // Cerrar el bloque else

        isSuccessfulResponse = targetEndpointResponse.success;
      } catch (endpointError) {
        this.logger.error(`Error calling target endpoint: ${endpointError.message}`);
        targetEndpointError = endpointError;
        targetEndpointResponse = {
          status: 0,
          statusText: 'Error',
          data: null,
          headers: {},
          error: endpointError.message ?? 'Unknown endpoint error',
          timestamp: DateTimeHelper.now().toISOString(),
          success: false,
          statusCode: 0,
          responseBody: null,
          responseHeaders: {},
          requestBody: {},
        };
        isSuccessfulResponse = false;
      }

      await this.handleWebhookResponse(logId, targetEndpointResponse, isSuccessfulResponse);

      const payload = {
        originalWebhookData: data.body,
        originalHeaders: data.headers,
        targetEndpointResponse: targetEndpointResponse,
        targetEndpointError: targetEndpointError,
        sentAt: DateTimeHelper.now().toISOString(),
        processingSuccess: isSuccessfulResponse,
        dataCompleteness: this.validateDataCompleteness(data, targetEndpointResponse),
      };

      const webhookRetryStatus = isSuccessfulResponse ? 'completed' : 'pending';
      const webhookRetryRetryCount = isSuccessfulResponse ? 1 : 0;

      await this.webhookRetryService.createWebhookRetry({
        auditLogId: logId ?? DateTimeHelper.generateProcessNumber().toString(),
        webhookType,
        targetEndpoint: targetEndpoint,
        targetMethod: targetMethod,
        payload,
        headers: configHeaders,
        maxRetries: maxRetries,
        status: webhookRetryStatus,
        retryCount: webhookRetryRetryCount,
        metadata: {
          sourceIp: data.metadata?.ip ?? 'unknown',
          userAgent: data.metadata?.userAgent ?? 'unknown',
          originalRequestId: logId ?? DateTimeHelper.generateProcessNumber().toString(),
          priority: 1,
          targetEndpointCalled: true,
          targetEndpointResponse: targetEndpointResponse,
          processingFailed: !isSuccessfulResponse,
          errorDetails: targetEndpointError,
        },
      });

      this.logger.log(`Webhook con reintentos configurado exitosamente (ID: ${logId || 'N/A'}) - Status: ${isSuccessfulResponse ? 'SUCCESS' : 'PENDING_RETRY'}`);
      
      return {
        success: true,
        data: {
          ...processedData,
          targetEndpointResponse,
          targetEndpointError,
          isSuccessfulResponse,
        },
        status: HttpStatusCode.OK,
        message: isSuccessfulResponse ? WEBHOOK_MESSAGES.PROCESSING_SUCCESS : WEBHOOK_MESSAGES.RETRY_CONFIGURED,
        metadata: processingMetadata,
        retryInfo: {
          maxRetries: maxRetries,
          targetEndpoint: targetEndpoint,
          targetEndpointResponse,
          targetEndpointError,
          isSuccessfulResponse,
          retryCount: webhookRetryRetryCount,
        },
      };
    } catch (error) {
      this.logger.error('Error al procesar webhook con reintentos', error);
      
      if (logId) {
        await this.updateWebhookLog(logId, 'error', null, error);
      }
      
      throw new ApiError(
        error.message ?? WEBHOOK_MESSAGES.PROCESSING_ERROR,
        HttpStatusCode.INTERNAL_SERVER_ERROR,
        error
      );
    }
  }

  async createErrorWebhookRetry(
    data: WebhookIncomingData,
    targetEndpoint?: string,
    logId?: string,
    maxRetries?: number,
    errorData?: any,
    targetMethod?: string,
    configHeaders?: Record<string, any>
  ): Promise<void> {
    const startTime = DateTimeHelper.now().toDate();
    this.logger.log(`Creando webhook retry para error (ID: ${logId || 'N/A'})`);

    try {
      const webhookType = this.detectWebhookType({
        endpoint: targetEndpoint ?? '',
        method: 'POST',
        url: targetEndpoint ?? '',
        headers: data.headers ?? {},
        body: data.body,
        query: {},
        sourceIp: data.metadata?.ip ?? 'unknown',
        userAgent: data.metadata?.userAgent ?? 'unknown',
        timestamp: startTime,
      });

      const config = await this.webhookConfigService.getWebhookConfig(webhookType);
      const defaultConfig = await this.webhookConfigService.getDefaultConfig();
      
      const finalTargetEndpoint = targetEndpoint ?? config?.targetEndpoint ?? defaultConfig.targetEndpoint;
      const finalTargetMethod = targetMethod ?? config?.targetMethod ?? defaultConfig.targetMethod;
      const finalMaxRetries = maxRetries ?? config?.maxRetries ?? defaultConfig.maxRetries;
      const finalConfigHeaders = configHeaders ?? config?.headers ?? {};

      const defaultTargetEndpointResponse = {
        status: 0,
        statusText: 'Not Attempted',
        data: null,
        headers: {},
        error: 'Processing failed before target endpoint call',
        timestamp: DateTimeHelper.now().toISOString(),
        success: false,
        statusCode: 0,
        responseBody: null,
        responseHeaders: {},
        requestBody: {},
      };

      const payload = {
        originalWebhookData: data.body,
        originalHeaders: data.headers,
        targetEndpointResponse: errorData?.targetEndpointResponse ?? defaultTargetEndpointResponse,
        errorData: errorData,
        sentAt: DateTimeHelper.now().toISOString(),
        processingFailed: true,
        dataCompleteness: this.validateDataCompleteness(data, errorData?.targetEndpointResponse ?? defaultTargetEndpointResponse),
      };

      await this.webhookRetryService.createWebhookRetry({
        auditLogId: logId ?? DateTimeHelper.generateProcessNumber().toString(),
        webhookType,
        targetEndpoint: finalTargetEndpoint,
        targetMethod: finalTargetMethod,
        payload,
        headers: finalConfigHeaders,
        maxRetries: finalMaxRetries,
        status: 'pending',
        retryCount: 0,
        metadata: {
          sourceIp: data.metadata?.ip ?? 'unknown',
          userAgent: data.metadata?.userAgent ?? 'unknown',
          originalRequestId: logId ?? DateTimeHelper.generateProcessNumber().toString(),
          priority: config?.metadata?.priority ?? 1,
          targetEndpointCalled: false,
          targetEndpointResponse: defaultTargetEndpointResponse,
          processingFailed: true,
          errorDetails: errorData?.error,
        },
      });

      this.logger.log(`Webhook retry para error creado exitosamente (ID: ${logId || 'N/A'})`);
    } catch (error) {
      this.logger.error('Error al crear webhook retry para error', error);
      throw error;
    }
  }

  private analyzePayload(requestData: WebhookRequestData): WebhookPayloadMetadata {
    const metadata: WebhookPayloadMetadata = {
      contentType: requestData.headers[WEBHOOK_HEADERS.CONTENT_TYPE] ?? 'unknown',
      contentLength: this.calculateContentLength(requestData.body),
      bodyKeys: this.extractKeys(requestData.body),
      headerKeys: Object.keys(requestData.headers ?? {}),
      queryKeys: Object.keys(requestData.query ?? {}),
      hasFiles: this.detectFiles(requestData.body),
      estimatedDataType: this.estimateDataType(requestData.body),
      signature: this.extractSignature(requestData.headers),
      webhookSource: this.detectWebhookSource(requestData.headers, requestData.body),
    };

    return metadata;
  }

  private detectWebhookType(requestData: WebhookRequestData): string {
    const { headers } = requestData;
    
    return WEBHOOK_TYPES.GENERIC;
  }

  private detectSourceApplication(requestData: WebhookRequestData): string {
    const userAgent = requestData.userAgent?.toLowerCase() || '';
    const headers = requestData.headers;
    
    if (userAgent.includes('github')) return WEBHOOK_SOURCES.GITHUB;
    if (userAgent.includes('slack')) return WEBHOOK_SOURCES.SLACK;
    if (userAgent.includes('stripe')) return WEBHOOK_SOURCES.STRIPE;
    if (userAgent.includes('shopify')) return WEBHOOK_SOURCES.SHOPIFY;
    if (userAgent.includes('paypal')) return WEBHOOK_SOURCES.PAYPAL;
    if (headers['x-forwarded-for']) return WEBHOOK_SOURCES.LOAD_BALANCER;
    
    return WEBHOOK_SOURCES.UNKNOWN;
  }

  private sanitizeHeaders(headers: Record<string, any>): Record<string, any> {
    const sensitiveKeys = [
      WEBHOOK_HEADERS.AUTHORIZATION, 
      WEBHOOK_HEADERS.X_API_KEY, 
      WEBHOOK_HEADERS.X_AUTH_TOKEN, 
      WEBHOOK_HEADERS.COOKIE
    ];
    const sanitized = { ...headers };
    
    sensitiveKeys.forEach(key => {
      if (sanitized[key]) {
        sanitized[key] = '***REDACTED***';
      }
    });
    
    return sanitized;
  }

  private validateWebhookData(data: WebhookIncomingData): WebhookValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];

    if (!data.body) {
      errors.push('Cuerpo del webhook vacío');
    }

    if (!data.headers || Object.keys(data.headers).length === 0) {
      warnings.push('No se encontraron headers en la solicitud');
    }

    if (data.metadata?.ip === 'unknown') {
      warnings.push('IP de origen desconocida');
    }

    const bodySize = JSON.stringify(data.body ?? {}).length;
    if (bodySize > WEBHOOK_PROCESSING.MAX_PAYLOAD_SIZE_BYTES) {
      warnings.push('Payload del webhook muy grande (>1MB)');
    }

    return {
      isValid: errors.length === 0,
      errors: errors.length > 0 ? errors : undefined,
      warnings: warnings.length > 0 ? warnings : undefined,
    };
  }

  private generateProcessingMetadata(data: WebhookIncomingData, startTime: Date): WebhookProcessingMetadata {
    return {
      payloadAnalysis: {
        bodyStructure: this.analyzeStructure(data.body),
        keyCount: this.countKeys(data.body),
        dataTypes: this.mapDataTypes(data.body),
        nestingLevel: this.calculateNestingLevel(data.body),
      },
      securityAnalysis: {
        hasSignature: this.hasValidSignature(data.headers),
        ipWhitelisted: this.isIpWhitelisted(data.metadata?.ip),
        userAgentTrusted: this.isTrustedUserAgent(data.metadata?.userAgent),
      },
      processingStats: {
        startTime,
        endTime: DateTimeHelper.now().toDate(),
        duration: DateTimeHelper.now().toDate().getTime() - startTime.getTime(),
      },
    };
  }

  private generateDataSummary(data: WebhookIncomingData): Record<string, any> {
    return {
      hasBody: !!data.body,
      bodyType: typeof data.body,
      headerCount: Object.keys(data.headers ?? {}).length,
      topLevelKeys: data.body ? Object.keys(data.body).slice(0, 10) : [],
      estimatedSize: JSON.stringify(data.body ?? {}).length,
    };
  }

  private extractKeys(obj: any, prefix = ''): string[] {
    if (!obj || typeof obj !== 'object') return [];
    
    const keys: string[] = [];
    for (const key in obj) {
      const fullKey = prefix ? `${prefix}.${key}` : key;
      keys.push(fullKey);
      
      if (typeof obj[key] === 'object' && obj[key] !== null && !Array.isArray(obj[key])) {
        keys.push(...this.extractKeys(obj[key], fullKey));
      }
    }
    
    return keys.slice(0, 50);
  }

  private calculateContentLength(body: any): number {
    return JSON.stringify(body ?? {}).length;
  }

  private detectFiles(body: any): boolean {
    const jsonString = JSON.stringify(body ?? {});
    return /data:image\/|base64|file|attachment|upload/.test(jsonString);
  }

  private estimateDataType(body: any): string {
    if (!body) return 'empty';
    if (Array.isArray(body)) return 'array';
    if (typeof body === 'object') return 'object';
    return typeof body;
  }

  private extractSignature(headers: Record<string, any>): string | undefined {
    const signatureHeaders = [
      'x-hub-signature-256',
      'x-slack-signature',
      'stripe-signature',
      'x-signature',
      'signature'
    ];
    
    for (const header of signatureHeaders) {
      if (headers[header]) {
        return header;
      }
    }
    
    return undefined;
  }

  private detectWebhookSource(headers: Record<string, any>, body: any): string | undefined {
    if (headers['x-github-event']) return 'GitHub';
    if (headers['x-slack-signature']) return 'Slack';
    if (headers['stripe-signature']) return 'Stripe';
    if (body?.source) return body.source;
    if (body?.provider) return body.provider;
    
    return undefined;
  }

  private analyzeStructure(obj: any): string {
    if (!obj) return 'null';
    if (Array.isArray(obj)) return 'array';
    if (typeof obj === 'object') {
      const keys = Object.keys(obj);
      return `object(${keys.length} keys)`;
    }
    return typeof obj;
  }

  private countKeys(obj: any): number {
    if (!obj || typeof obj !== 'object') return 0;
    return Object.keys(obj).length;
  }

  private mapDataTypes(obj: any): Record<string, string> {
    if (!obj || typeof obj !== 'object') return {};
    
    const types: Record<string, string> = {};
    for (const [key, value] of Object.entries(obj)) {
      types[key] = Array.isArray(value) ? 'array' : typeof value;
    }
    
    return types;
  }

  private calculateNestingLevel(obj: any, level = 0): number {
    if (!obj || typeof obj !== 'object') return level;
    
    let maxLevel = level;
    for (const value of Object.values(obj)) {
      if (value && typeof value === 'object') {
        const nestedLevel = this.calculateNestingLevel(value, level + 1);
        maxLevel = Math.max(maxLevel, nestedLevel);
      }
    }
    
    return maxLevel;
  }

  private hasValidSignature(headers: Record<string, any>): boolean {
    return !!this.extractSignature(headers);
  }

  private isIpWhitelisted(ip?: string): boolean {
    if (!ip) return false;
    
    const whitelistedRanges = [
      '127.0.0.1',
      '::1',
      '10.0.0.0/8',
      '172.16.0.0/12',
      '192.168.0.0/16'
    ];
    
    return whitelistedRanges.some(range => ip.startsWith(range.split('/')[0]));
  }

  private isTrustedUserAgent(userAgent?: string): boolean {
    if (!userAgent) return false;
    
    const trustedAgents = ['github', 'slack', 'stripe', 'shopify', 'paypal'];
    return trustedAgents.some(agent => userAgent.toLowerCase().includes(agent));
  }

  private isSuccessfulStatusCode(statusCode: number): boolean {
    return statusCode >= 200 && statusCode < 300;
  }

  private async callTargetEndpoint(targetEndpoint: string, method: string, configHeaders: Record<string, any>, requestBody: any): Promise<any> {
    if (!targetEndpoint) {
      this.logger.warn('No target endpoint provided for request');
      return {
        status: 0,
        statusText: 'No Target Endpoint',
        data: null,
        headers: {},
        requestHeaders: {},
        error: 'No target endpoint provided',
        timestamp: DateTimeHelper.now().toISOString(),
      };
    }

    const requestHeaders = {
      ...configHeaders
    };
 
    try {
      this.logger.log(`Making ${method} request to target endpoint: ${targetEndpoint}`);
      this.logger.debug(`Request headers: ${JSON.stringify(requestHeaders)}`);
      this.logger.debug(`Request body: ${JSON.stringify(requestBody)}`);

      const response = await firstValueFrom(
        this.httpService.request({
          url: targetEndpoint,
          method,
          headers: requestHeaders,
          data: requestBody,
          timeout: 30000,
        })
      );

      this.logger.log(`Target endpoint response received: ${response.status} ${response.statusText}`);
      this.logger.debug(`Response headers: ${JSON.stringify(response.headers)}`);
      
      const isSuccess = this.isSuccessfulStatusCode(response.status);
      
      return {
        status: response.status,
        statusText: response.statusText,
        data: response.data,
        headers: response.headers,
        requestHeaders,
        requestUrl: targetEndpoint,
        requestMethod: method,
        timestamp: DateTimeHelper.now().toISOString(),
        success: isSuccess,
        statusCode: response.status,
        responseBody: response.data,
        responseHeaders: response.headers,
        requestBody,
      };
    } catch (error) {
      this.logger.error(`Error calling target endpoint ${targetEndpoint}:`, error.message);
      
      const statusCode = error.response?.status ?? 500;
      
      return {
        status: statusCode,
        statusText: error.response?.statusText ?? 'Unknown Error',
        data: error.response?.data ?? null,
        headers: error.response?.headers ?? {},
        requestHeaders,
        requestUrl: targetEndpoint,
        requestMethod: method,
        error: error.message ?? 'Unknown error',
        errorDetails: {
          code: error.code,
          name: error.name,
          stack: error.stack,
        },
        timestamp: DateTimeHelper.now().toISOString(),
        success: false,
        statusCode,
        responseBody: error.response?.data ?? null,
        responseHeaders: error.response?.headers ?? {},
        requestBody,
      };
    }
  }

  private async getInvoice(number: string, serie: string, supplierRuc: string): Promise<InvoiceFactor | null> {
    const requestHeaders = {
      'Content-Type': 'application/json',
    };
    const url = `${this.configService.get<string>('MGI_FACTOR_API_URL')}/webhook/invoice`;

    const requestBody = {
      number,
      serie,
      supplier_ruc: supplierRuc,
    };
 
    try {
      this.logger.log(`Making request to target endpoint: ${url}`);
      this.logger.debug(`Request headers: ${JSON.stringify(requestHeaders)}`);
      this.logger.debug(`Request body: ${JSON.stringify(requestBody)}`);

      const response = await firstValueFrom(
        this.httpService.request<{ data: InvoiceFactor, successful: boolean, message?: string }>({
          url: url,
          method: 'POST',
          headers: requestHeaders,
          data: requestBody,
          timeout: 30000,
        })
      );

      this.logger.log(`Target endpoint response received: ${response.status} ${response.statusText}`);
      this.logger.debug(`Response headers: ${JSON.stringify(response.headers)}`);
      
      const isSuccess = this.isSuccessfulStatusCode(response.status);

      if (!isSuccess || !response.data.successful) {
        this.logger.warn(`Request to ${url} was not successful: ${response.status} - ${response.data.message || 'No message'}`);
        return null;
      }
      
      return response.data.data;
    } catch (error) {
      this.logger.error(`Error calling target endpoint ${url}:`, error.message);
      
      const statusCode = error.response?.status ?? 500;
      
      return null;
    }
  }

  private validateDataCompleteness(data: WebhookIncomingData, targetEndpointResponse: any): {
    isValid: boolean;
    missingData: string[];
    warnings: string[];
  } {
    const missingData = this.getMissingData(data, targetEndpointResponse);
    const warnings = this.getWarnings(data);

    return {
      isValid: missingData.length === 0,
      missingData,
      warnings,
    };
  }

  private getMissingData(data: WebhookIncomingData, targetEndpointResponse: any): string[] {
    const missingData: string[] = [];

    if (!data.body) missingData.push('webhook_body');
    if (!data.headers || Object.keys(data.headers).length === 0) missingData.push('webhook_headers');
    if (!targetEndpointResponse) missingData.push('target_endpoint_response');

    return missingData;
  }

  private getWarnings(data: WebhookIncomingData): string[] {
    const warnings: string[] = [];

    if (!data.metadata?.ip || data.metadata.ip === 'unknown') warnings.push('webhook_source_ip_unknown');
    if (!data.metadata?.userAgent || data.metadata.userAgent === 'unknown') warnings.push('webhook_user_agent_unknown');

    return warnings;
  }

  // Extracted logic for processing webhook response
  private async handleWebhookResponse(logId: string | undefined, response: any, isSuccessful: boolean): Promise<void> {
    this.logger.log(`Resultado del servicio llamado: ${JSON.stringify(response)}`);

    if (logId) {
      const auditLogUpdate = {
        status: isSuccessful ? 'success' : 'error',
        response,
      };

      await this.updateWebhookLog(logId, auditLogUpdate.status, auditLogUpdate.response);
    }
  }
}

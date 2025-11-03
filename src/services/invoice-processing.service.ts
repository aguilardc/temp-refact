import { Injectable, Logger, ConflictException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { createHash } from 'crypto';
import { InvoiceProcessing, InvoiceProcessingDocument } from '../schemas/invoice-processing.schema';
import { DateTimeHelper } from '../common/constants/datetime.constants';
import { 
  InvoiceData, 
  CreateInvoiceProcessingData, 
  UpdateCavaliIntegrationData 
} from '../interfaces/invoice-processing.interface';

@Injectable()
export class InvoiceProcessingService {
  private readonly logger = new Logger(InvoiceProcessingService.name);

  constructor(
    @InjectModel(InvoiceProcessing.name) 
    private readonly invoiceProcessingModel: Model<InvoiceProcessingDocument>,
  ) {
    this.logger.debug('InvoiceProcessing schema fields:', Object.keys(this.invoiceProcessingModel.schema.paths));
    this.logger.debug('InvoiceProcessing schema has processingResult:', 'invoices.processingResult' in this.invoiceProcessingModel.schema.paths);
    
    const invoicesSchema = this.invoiceProcessingModel.schema.paths.invoices;
    if (invoicesSchema && invoicesSchema.schema) {
      this.logger.debug('Invoices sub-schema fields:', Object.keys(invoicesSchema.schema.paths));
      this.logger.debug('Invoices sub-schema has processingResult:', 'processingResult' in invoicesSchema.schema.paths);
    }
  }

  /**
   * Genera un identificador único para una factura basado en datos críticos
   */
  private generateInvoiceUniqueId(supplierRuc: string, invoiceNumber: string, invoiceDate: Date): string {
    const dateStr = DateTimeHelper.fromDate(invoiceDate).format('YYYY-MM-DD');
    return `${supplierRuc}-${invoiceNumber}-${dateStr}`;
  }

  /**
   * Calcula el hash MD5 de un archivo
   */
  private calculateFileHash(buffer: Buffer): string {
    return createHash('md5').update(buffer).digest('hex');
  }

  /**
   * Extrae serie y numeración del número de factura
   */
  private extractSeriesAndNumeration(invoiceNumber: string): { series: string; numeration: string } {
    const parts = invoiceNumber.split('-');
    return {
      series: parts[0] || '',
      numeration: parts[1] || ''
    };
  }

  /**
   * Valida si existe una factura duplicada por CID
   * Solo considera como duplicado si el envío a Cavali fue exitoso
   */
  async validateDuplicateByCid(cid: string): Promise<{ isDuplicate: boolean; processNumber?: number }> {
    const existingByCid = await this.invoiceProcessingModel.findOne({
      cid: cid,
      'cavaliIntegration.success': true
    });

    if (existingByCid) {
      return {
        isDuplicate: true,
        processNumber: existingByCid.processNumber
      };
    }

    return { isDuplicate: false };
  }

  /**
   * Valida si existe una factura duplicada por contenido
   * Solo considera como duplicado si el envío a Cavali fue exitoso
   */
  async validateDuplicateInvoices(invoices: InvoiceData[]): Promise<void> {
    const duplicateChecks = invoices.map(async (invoice) => {
      const invoiceUniqueId = this.generateInvoiceUniqueId(
        invoice.supplierRuc,
        invoice.invoiceNumber,
        invoice.invoiceDate
      );

      const fileHash = this.calculateFileHash(invoice.fileBuffer);

      // Verificar duplicado por contenido de factura usando el nuevo campo uniqueInvoiceIds
      // Solo procesos exitosos tienen sus IDs en este campo
      const existingByContent = await this.invoiceProcessingModel.findOne({
        uniqueInvoiceIds: invoiceUniqueId,
        'cavaliIntegration.success': true
      });

      if (existingByContent) {
        throw new ConflictException(
          `Duplicate invoice detected: ${invoice.fileName}. ` +
          `Invoice ${invoice.invoiceNumber} from supplier ${invoice.supplierRuc} ` +
          `dated ${DateTimeHelper.fromDate(invoice.invoiceDate).format('YYYY-MM-DD')} ` +
          `was already processed successfully in process ${existingByContent.processNumber}`
        );
      }

      // Verificar duplicado por hash de archivo - mantener búsqueda en array de invoices
      const existingByHash = await this.invoiceProcessingModel.findOne({
        'invoices.fileHash': fileHash,
        'cavaliIntegration.success': true
      });

      if (existingByHash) {
        throw new ConflictException(
          `Archivo duplicado detectado: ${invoice.fileName}. ` +
          `Este archivo exacto ya fue procesado exitosamente en el proceso ${existingByHash.processNumber}`
        );
      }

      // Log para procesos fallidos que pueden ser reenviados
      const existingFailedByContent = await this.invoiceProcessingModel.findOne({
        'invoices.invoiceUniqueId': invoiceUniqueId,
        'cavaliIntegration.success': false
      });

      if (existingFailedByContent) {
        this.logger.warn(
          `Se encontró un intento fallido previo para la factura ${invoice.invoiceNumber} ` +
          `del proveedor ${invoice.supplierRuc} en el proceso ${existingFailedByContent.processNumber}. ` +
          `Permitiendo reintento...`
        );
      }

      return { invoiceUniqueId, fileHash };
    });

    await Promise.all(duplicateChecks);
  }

  /**
   * Crea un nuevo registro de procesamiento de facturas
   */
  async createInvoiceProcessing(data: CreateInvoiceProcessingData): Promise<InvoiceProcessingDocument> {
    this.logger.log(`Creando registro de procesamiento de facturas para el proceso ${data.processNumber}`);

    this.logger.debug('Received invoices data:');
    data.invoices.forEach((invoice, index) => {
      this.logger.debug(`Invoice ${index} fileName:`, invoice.fileName);
    });

    await this.validateDuplicateInvoices(data.invoices);

    const processedInvoices = data.invoices.map(invoice => {
      const { series, numeration } = this.extractSeriesAndNumeration(invoice.invoiceNumber);
      const invoiceUniqueId = this.generateInvoiceUniqueId(
        invoice.supplierRuc,
        invoice.invoiceNumber,
        invoice.invoiceDate
      );
      const fileHash = this.calculateFileHash(invoice.fileBuffer);

      this.logger.debug(`Processing invoice ${invoice.fileName}`);

      return {
        fileName: invoice.fileName,
        fileHash,
        fileSize: invoice.fileSize,
        invoiceNumber: invoice.invoiceNumber,
        invoiceSeries: series,
        invoiceNumeration: numeration,
        supplierRuc: invoice.supplierRuc,
        clientRuc: invoice.clientRuc,
        invoiceAmount: invoice.invoiceAmount,
        invoiceDate: invoice.invoiceDate,
        invoiceUniqueId,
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
        requestBody: invoice.requestBody,
        dataBody: invoice.dataBody,
        dataXML: invoice.dataXML,
      };
    });

    this.logger.debug('Invoice processing object to save:');
    this.logger.debug('processedInvoices length:', processedInvoices.length);
    this.logger.debug('First invoice keys:', Object.keys(processedInvoices[0] || {}));
    this.logger.debug('DataXML to save:', data.dataXML?.length + ' items');
    this.logger.debug('DataBody to save:', data.dataBody?.length + ' items');

    const invoiceProcessing = new this.invoiceProcessingModel({
      userId: data.userId,
      processNumber: data.processNumber,
      auditLogId: data.auditLogId,
      cid: data.cid,
      retryCount: data.retryCount ?? 0,
      totalFiles: data.invoices.length,
      successfulFiles: data.invoices.filter(i => i.validationStatus === 'valid').length,
      failedFiles: data.invoices.filter(i => i.validationStatus === 'invalid').length,
      dataXML: data.dataXML,
      dataBody: data.dataBody,
      state: data.state || 'REGISTRADO',
      invoices: processedInvoices,
      integrationVersion: '1.0.0',
      requestOrigin: data.requestOrigin ?? 'api',
      createdAt: DateTimeHelper.getDatabaseDate(),
      updatedAt: DateTimeHelper.getDatabaseDate(),
    });

    const result = await invoiceProcessing.save();
    this.logger.log(`Registro de procesamiento de facturas creado con ID: ${result._id}`);
    
    this.logger.debug('Saved invoice processing result:');

    
    return result;
  }

  /**
   * Actualiza el estado de la integración con Cavali
   */
  async updateCavaliIntegration(data: UpdateCavaliIntegrationData): Promise<void> {
    this.logger.log(`Actualizando integración con Cavali para el proceso ${data.processNumber}`);

    const updateData: any = {
      'cavaliIntegration.attempted': true,
      'cavaliIntegration.success': data.success,
      'cavaliIntegration.attemptedAt': DateTimeHelper.now().toDate(),
      updatedAt: DateTimeHelper.getDatabaseDate(),
    };

    if (data.success) {
      updateData['cavaliIntegration.completedAt'] = DateTimeHelper.now().toDate();
      updateData['cavaliIntegration.cavaliProcessId'] = data.cavaliProcessId;
      updateData['cavaliIntegration.cavaliResultCode'] = data.cavaliResultCode;
      updateData['cavaliIntegration.cavaliMessage'] = data.cavaliMessage;
      updateData['idProceso'] = data.cavaliProcessId;
      
      updateData['invoices.$[validInvoice].processed'] = true;
      updateData['invoices.$[validInvoice].processedAt'] = DateTimeHelper.now().toDate();

      const doc = await this.invoiceProcessingModel.findOne({ processNumber: data.processNumber });
      if (doc) {
        const validInvoiceIds = doc.invoices
          .filter(invoice => invoice.validationStatus === 'valid')
          .map(invoice => invoice.invoiceUniqueId);
        
        updateData['$addToSet'] = { uniqueInvoiceIds: { $each: validInvoiceIds } };
      }
    } else {
      updateData['cavaliIntegration.errorMessage'] = data.errorMessage;
      updateData['$inc'] = { 'cavaliIntegration.retryCount': 1 };
      updateData['cavaliIntegration.lastRetryAt'] = DateTimeHelper.now().toDate();
    }

    const result = await this.invoiceProcessingModel.updateOne(
      { processNumber: data.processNumber },
      updateData,
      { 
        arrayFilters: [{ 'validInvoice.validationStatus': 'valid' }]
      }
    );

    if (result.matchedCount === 0) {
      this.logger.warn(`No se encontró registro de procesamiento de facturas para el proceso ${data.processNumber}`);
    } else {
      this.logger.log(`Integración con Cavali actualizada para el proceso ${data.processNumber}: ${data.success ? 'EXITOSO' : 'FALLIDO'}`);
    }
  }

  /**
   * Actualiza el estado del procesamiento de facturas
   */
  async updateState(processNumber: number, newState: 'REGISTRADO' | 'VERIFICADO' | 'ERROR'): Promise<void> {
    this.logger.log(`Actualizando estado del proceso ${processNumber} a ${newState}`);

    const result = await this.invoiceProcessingModel.updateOne(
      { processNumber },
      { 
        state: newState,
        updatedAt: DateTimeHelper.getDatabaseDate()
      }
    );

    if (result.matchedCount === 0) {
      this.logger.warn(`No se encontró registro de procesamiento de facturas para el proceso ${processNumber}`);
    } else {
      this.logger.log(`Estado del proceso ${processNumber} actualizado a ${newState}`);
    }
  }

  /**
   * Actualiza el id process de Cavali en los registros de facturas
   */
  async updateProcessId(processNumber: number, processId: number): Promise<void> {
    this.logger.log(`Actualizando codigo de proceso del proceso ${processNumber}`);

    const result = await this.invoiceProcessingModel.updateOne(
      { processNumber },
      { 
        idProceso: processId,
        updatedAt: DateTimeHelper.getDatabaseDate()
      }
    );

    if (result.matchedCount === 0) {
      this.logger.warn(`No se encontró registro de procesamiento de facturas para el proceso ${processNumber}`);
    } else {
      this.logger.log(`Id de proceso actualizado a ${processId} para el proceso ${processNumber}`);
    }
  }

  /**
   * Obtiene un registro de procesamiento por número de proceso
   */
  async getByProcessNumber(processNumber: number): Promise<InvoiceProcessingDocument | null> {
    return this.invoiceProcessingModel.findOne({ processNumber }).exec();
  }

  /**
   * Obtiene registros de procesamiento por usuario
   */
  async getByUserId(userId: string, limit: number = 50): Promise<InvoiceProcessingDocument[]> {
    return this.invoiceProcessingModel
      .find({ userId })
      .sort({ createdAt: -1 })
      .limit(limit)
      .exec();
  }

  /**
   * Obtiene estadísticas de procesamiento
   */
  async getProcessingStats(userId?: string): Promise<any> {
    const matchStage = userId ? { userId } : {};
    
    const stats = await this.invoiceProcessingModel.aggregate([
      { $match: matchStage },
      {
        $group: {
          _id: null,
          totalProcesses: { $sum: 1 },
          totalInvoices: { $sum: '$totalFiles' },
          successfulInvoices: { $sum: '$successfulFiles' },
          failedInvoices: { $sum: '$failedFiles' },
          successfulIntegrations: {
            $sum: { $cond: ['$cavaliIntegration.success', 1, 0] }
          },
          failedIntegrations: {
            $sum: { $cond: [{ $and: ['$cavaliIntegration.attempted', { $not: '$cavaliIntegration.success' }] }, 1, 0] }
          }
        }
      }
    ]);

    return stats[0] || {
      totalProcesses: 0,
      totalInvoices: 0,
      successfulInvoices: 0,
      failedInvoices: 0,
      successfulIntegrations: 0,
      failedIntegrations: 0
    };
  }

  /**
   * Obtiene procesos fallidos que pueden ser reintentados
   */
  async getFailedProcessesForRetry(maxRetries: number = 3): Promise<InvoiceProcessingDocument[]> {
    return this.invoiceProcessingModel
      .find({
        'cavaliIntegration.attempted': true,
        'cavaliIntegration.success': false,
        'cavaliIntegration.retryCount': { $lt: maxRetries }
      })
      .sort({ 'cavaliIntegration.lastRetryAt': 1 })
      .exec();
  }

  /**
   * Obtiene registros de procesamiento por CID
   */
  async getByCid(cid: string): Promise<InvoiceProcessingDocument | null> {
    return this.invoiceProcessingModel.findOne({ cid }).exec();
  }

  /**
   * Obtiene múltiples registros de procesamiento por CIDs
   */
  async getByCids(cids: string[]): Promise<InvoiceProcessingDocument[]> {
    this.logger.debug(`Buscando registros para CIDs: ${cids.join(', ')}`);
    this.logger.debug(`Query: { cid: { $in: [${cids.map(c => `"${c}"`).join(', ')}] } }`);
    
    const results = await this.invoiceProcessingModel.find({ cid: { $in: cids } }).exec();
    
    this.logger.debug(`Encontrados ${results.length} registros`);
    this.logger.debug(`CIDs encontrados: ${results.map(r => r.cid).join(', ')}`);
    
    if (results.length === 0) {
      this.logger.debug(`No se encontraron registros para ninguno de los CIDs solicitados`);
    }
    
    return results;
  }

  /**
   * Busca una factura por idProceso
   */
  async findByIdProceso(idProceso: number): Promise<InvoiceProcessing | null> {
    try {
      this.logger.log(`Buscando factura con idProceso: ${idProceso}`);
      return await this.invoiceProcessingModel.findOne({ idProceso }).exec();
    } catch (error) {
      this.logger.error(`Error al buscar factura con idProceso: ${idProceso}`, error);
      throw error;
    }
  }

  /**
   * Obtiene todas las facturas no completadas
   */
  async getIncompletedInvoices(limit: number = 100): Promise<InvoiceProcessingDocument[]> {
    try {
      this.logger.debug(`Buscando facturas no completadas (completed = false), límite: ${limit}`);
      
      const results = await this.invoiceProcessingModel
        .find({ completed: false })
        .sort({ createdAt: -1 })
        .limit(limit)
        .exec();
      
      this.logger.debug(`Encontradas ${results.length} facturas no completadas`);
      
      return results;
    } catch (error) {
      this.logger.error('Error al buscar facturas no completadas:', error);
      throw error;
    }
  }

  /**
   * Marca una factura como completada
   */
  async markAsCompleted(processNumber: number): Promise<void> {
    try {
      this.logger.log(`Marcando factura ${processNumber} como completada`);
      
      const result = await this.invoiceProcessingModel.updateOne(
        { processNumber },
        { 
          completed: true,
          updatedAt: DateTimeHelper.getDatabaseDate()
        }
      );

      if (result.matchedCount === 0) {
        this.logger.warn(`No se encontró registro de procesamiento de facturas para el proceso ${processNumber}`);
      } else {
        this.logger.log(`Factura ${processNumber} marcada como completada`);
      }
    } catch (error) {
      this.logger.error(`Error al marcar factura ${processNumber} como completada:`, error);
      throw error;
    }
  }
}
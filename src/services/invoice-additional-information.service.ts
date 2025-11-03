import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, FilterQuery } from 'mongoose';
import { InvoiceAdditionalInformation, InvoiceAdditionalInformationDocument } from '../schemas/invoice-additional-information.schema';
import { DateTimeHelper } from '../common/constants/datetime.constants';
import { ValidationError, ApiError } from '../common/errors';
import { HttpStatusCode } from '../common/http-status-codes';

export interface CreateInvoiceAdditionalInformationDto {
  userId: string;
  auditLogId: string;
  invoices: Array<{
    invoiceUniqueId: string;
    providerRuc: number;
    series: string;
    numeration: number;
    authorizationNumber?: string;
    invoiceType: string;
    department: string;
    province: string;
    district: string;
    addressSupplier: string;
    acqDepartment: string;
    acqProvince: string;
    acqDistrict: string;
    addressAcquirer: string;
    expirationDate: string;
    deliverDateAcq: string;
    aceptedDate: string;
    paymentDate: string;
    typePayment: number;
    numberQuota: number;
    netAmount: number;
    otherOne: string;
    otherTwo: string;
    additionalFieldOne?: any;
    additionalFieldTwo?: any;
    paymentDetail: {
      payment: Array<{
        number: number;
        netAmount: number;
        paymentDate: string;
      }>;
    };
    validationStatus: 'valid' | 'invalid';
    validationErrors?: string[];
    originalInvoiceId?: string;
    originalProcessNumber?: number;
  }>;
  integrationVersion?: string;
  requestOrigin?: string;
}

export interface UpdateCavaliIntegrationDto {
  attempted: boolean;
  success: boolean;
  attemptedAt?: Date;
  completedAt?: Date;
  cavaliProcessId?: number;
  cavaliResultCode?: number;
  cavaliMessage?: string;
  errorMessage?: string;
  retryCount?: number;
  lastRetryAt?: Date;
}

@Injectable()
export class InvoiceAdditionalInformationService {
  private readonly logger = new Logger(InvoiceAdditionalInformationService.name);

  constructor(
    @InjectModel(InvoiceAdditionalInformation.name)
    private readonly invoiceAdditionalInformationModel: Model<InvoiceAdditionalInformationDocument>,
  ) {}

  async createInvoiceAdditionalInformation(
    createDto: CreateInvoiceAdditionalInformationDto
  ): Promise<InvoiceAdditionalInformation> {
    try {
      const processNumber = DateTimeHelper.generateProcessNumber();
      
      const successfulInvoices = createDto.invoices.filter(
        invoice => invoice.validationStatus === 'valid'
      ).length;
      
      const failedInvoices = createDto.invoices.filter(
        invoice => invoice.validationStatus === 'invalid'
      ).length;

      const invoiceAdditionalInformation = new this.invoiceAdditionalInformationModel({
        ...createDto,
        processNumber,
        totalInvoices: createDto.invoices.length,
        successfulInvoices,
        failedInvoices,
        createdAt: DateTimeHelper.getDatabaseDate(),
        updatedAt: DateTimeHelper.getDatabaseDate(),
      });

      const savedRecord = await invoiceAdditionalInformation.save();
      
      this.logger.log(
        `Información adicional de facturas creada: ID ${savedRecord._id}, Proceso ${processNumber}, ` +
        `Facturas: ${successfulInvoices} exitosas, ${failedInvoices} fallidas`
      );

      return savedRecord.toObject();
    } catch (error) {
      this.logger.error('Error al crear información adicional de facturas:', error);
      throw new ApiError(
        'Error al crear registro de información adicional de facturas',
        HttpStatusCode.INTERNAL_SERVER_ERROR,
        error
      );
    }
  }

  async findById(id: string): Promise<InvoiceAdditionalInformation | null> {
    try {
      const record = await this.invoiceAdditionalInformationModel.findById(id).lean().exec();
      return record;
    } catch (error) {
      this.logger.error(`Error al buscar información adicional por ID ${id}:`, error);
      throw new ApiError(
        'Error al buscar información adicional de facturas',
        HttpStatusCode.INTERNAL_SERVER_ERROR,
        error
      );
    }
  }

  async findByProcessNumber(processNumber: number): Promise<InvoiceAdditionalInformation | null> {
    try {
      const record = await this.invoiceAdditionalInformationModel
        .findOne({ processNumber })
        .lean()
        .exec();
      return record;
    } catch (error) {
      this.logger.error(`Error al buscar información adicional por proceso ${processNumber}:`, error);
      throw new ApiError(
        'Error al buscar información adicional de facturas',
        HttpStatusCode.INTERNAL_SERVER_ERROR,
        error
      );
    }
  }

  async findByInvoiceUniqueId(invoiceUniqueId: string): Promise<InvoiceAdditionalInformation | null> {
    try {
      const record = await this.invoiceAdditionalInformationModel
        .findOne({ 'invoices.invoiceUniqueId': invoiceUniqueId })
        .lean()
        .exec();
      return record;
    } catch (error) {
      this.logger.error(`Error al buscar información adicional por invoiceUniqueId ${invoiceUniqueId}:`, error);
      throw new ApiError(
        'Error al buscar información adicional de facturas',
        HttpStatusCode.INTERNAL_SERVER_ERROR,
        error
      );
    }
  }

  async updateCavaliIntegration(
    id: string,
    updateDto: UpdateCavaliIntegrationDto
  ): Promise<void> {
    try {
      const updateData: any = {
        'cavaliIntegration': updateDto,
        updatedAt: DateTimeHelper.getDatabaseDate(),
      };

      await this.invoiceAdditionalInformationModel
        .findByIdAndUpdate(id, updateData)
        .exec();

      this.logger.log(`Integración Cavali actualizada para ID ${id}: ${updateDto.success ? 'Exitoso' : 'Fallido'}`);
    } catch (error) {
      this.logger.error(`Error al actualizar integración Cavali para ID ${id}:`, error);
      throw new ApiError(
        'Error al actualizar integración Cavali',
        HttpStatusCode.INTERNAL_SERVER_ERROR,
        error
      );
    }
  }

  async updateInvoiceProcessingStatus(
    id: string,
    invoiceUniqueId: string,
    processed: boolean,
    processedAt?: Date
  ): Promise<void> {
    try {
      const updateData: any = {
        $set: {
          'invoices.$.processed': processed,
          'invoices.$.processedAt': processedAt || DateTimeHelper.getDatabaseDate(),
          updatedAt: DateTimeHelper.getDatabaseDate(),
        },
      };

      await this.invoiceAdditionalInformationModel
        .updateOne(
          { _id: id, 'invoices.invoiceUniqueId': invoiceUniqueId },
          updateData
        )
        .exec();

      this.logger.log(`Estado de procesamiento actualizado para factura ${invoiceUniqueId}: ${processed}`);
    } catch (error) {
      this.logger.error(`Error al actualizar estado de procesamiento para factura ${invoiceUniqueId}:`, error);
      throw new ApiError(
        'Error al actualizar estado de procesamiento',
        HttpStatusCode.INTERNAL_SERVER_ERROR,
        error
      );
    }
  }

  async findInvoiceAdditionalInformation(
    filters: {
      userId?: string;
      processNumber?: number;
      invoiceUniqueId?: string;
      providerRuc?: number;
      series?: string;
      numeration?: number;
      typePayment?: number;
      cavaliSuccess?: boolean;
      startDate?: Date;
      endDate?: Date;
      page?: number;
      limit?: number;
    } = {}
  ): Promise<{
    data: InvoiceAdditionalInformation[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  }> {
    try {
      const {
        userId,
        processNumber,
        invoiceUniqueId,
        providerRuc,
        series,
        numeration,
        typePayment,
        cavaliSuccess,
        startDate,
        endDate,
        page = 1,
        limit = 20,
      } = filters;

      const queryFilters: FilterQuery<InvoiceAdditionalInformationDocument> = {};

      if (userId) {
        queryFilters.userId = userId;
      }

      if (processNumber) {
        queryFilters.processNumber = processNumber;
      }

      if (invoiceUniqueId) {
        queryFilters['invoices.invoiceUniqueId'] = invoiceUniqueId;
      }

      if (providerRuc) {
        queryFilters['invoices.providerRuc'] = providerRuc;
      }

      if (series) {
        queryFilters['invoices.series'] = series;
      }

      if (numeration) {
        queryFilters['invoices.numeration'] = numeration;
      }

      if (typePayment !== undefined) {
        queryFilters['invoices.typePayment'] = typePayment;
      }

      if (cavaliSuccess !== undefined) {
        queryFilters['cavaliIntegration.success'] = cavaliSuccess;
      }

      if (startDate || endDate) {
        queryFilters.createdAt = {};
        if (startDate) {
          queryFilters.createdAt.$gte = DateTimeHelper.parseInvoiceDate(startDate.toISOString());
        }
        if (endDate) {
          queryFilters.createdAt.$lte = DateTimeHelper.endOfDay(endDate).toDate();
        }
      }

      const skip = (page - 1) * limit;

      const [data, total] = await Promise.all([
        this.invoiceAdditionalInformationModel
          .find(queryFilters)
          .sort({ createdAt: -1 })
          .skip(skip)
          .limit(limit)
          .lean()
          .exec(),
        this.invoiceAdditionalInformationModel.countDocuments(queryFilters).exec(),
      ]);

      const totalPages = Math.ceil(total / limit);

      return {
        data,
        total,
        page,
        limit,
        totalPages,
      };
    } catch (error) {
      this.logger.error('Error al buscar información adicional de facturas:', error);
      throw new ApiError(
        'Error al buscar información adicional de facturas',
        HttpStatusCode.INTERNAL_SERVER_ERROR,
        error
      );
    }
  }

  async getStatistics(userId?: string): Promise<{
    totalRecords: number;
    totalInvoices: number;
    successfulInvoices: number;
    failedInvoices: number;
    successfulCavaliIntegrations: number;
    failedCavaliIntegrations: number;
    averageInvoicesPerRecord: number;
  }> {
    try {
      const matchStage: any = {};
      if (userId) {
        matchStage.userId = userId;
      }

      const pipeline = [
        { $match: matchStage },
        {
          $group: {
            _id: null,
            totalRecords: { $sum: 1 },
            totalInvoices: { $sum: '$totalInvoices' },
            successfulInvoices: { $sum: '$successfulInvoices' },
            failedInvoices: { $sum: '$failedInvoices' },
            successfulCavaliIntegrations: {
              $sum: { $cond: ['$cavaliIntegration.success', 1, 0] }
            },
            failedCavaliIntegrations: {
              $sum: { $cond: [{ $and: ['$cavaliIntegration.attempted', { $not: '$cavaliIntegration.success' }] }, 1, 0] }
            },
          }
        }
      ];

      const result = await this.invoiceAdditionalInformationModel.aggregate(pipeline).exec();
      
      if (result.length === 0) {
        return {
          totalRecords: 0,
          totalInvoices: 0,
          successfulInvoices: 0,
          failedInvoices: 0,
          successfulCavaliIntegrations: 0,
          failedCavaliIntegrations: 0,
          averageInvoicesPerRecord: 0,
        };
      }

      const stats = result[0];
      const averageInvoicesPerRecord = stats.totalRecords > 0 
        ? stats.totalInvoices / stats.totalRecords 
        : 0;

      return {
        totalRecords: stats.totalRecords,
        totalInvoices: stats.totalInvoices,
        successfulInvoices: stats.successfulInvoices,
        failedInvoices: stats.failedInvoices,
        successfulCavaliIntegrations: stats.successfulCavaliIntegrations,
        failedCavaliIntegrations: stats.failedCavaliIntegrations,
        averageInvoicesPerRecord: Math.round(averageInvoicesPerRecord * 100) / 100,
      };
    } catch (error) {
      this.logger.error('Error al obtener estadísticas de información adicional:', error);
      throw new ApiError(
        'Error al obtener estadísticas',
        HttpStatusCode.INTERNAL_SERVER_ERROR,
        error
      );
    }
  }
} 
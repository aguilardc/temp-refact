import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, FilterQuery } from 'mongoose';
import { AuditLog, AuditLogDocument } from '../schemas/audit-log.schema';
import { CreateAuditLogDto, AuditLogQueryDto, AuditLevel, RequestType } from '../dto/audit-log.dto';
import { SENSITIVE_HEADERS, SENSITIVE_FIELDS, maskSensitiveData } from '../common/constants/http.constants';
import { DateTimeHelper } from '../common/constants/datetime.constants';
import { PROCESS_FLAGS, ProcessFlag } from '../common/constants/process-flags.constants';

@Injectable()
export class AuditLogService {
  private readonly logger = new Logger(AuditLogService.name);

  constructor(
    @InjectModel(AuditLog.name) private readonly auditLogModel: Model<AuditLogDocument>,
  ) {}

  /**
   * Crea un nuevo log de auditoría
   */
  async createAuditLog(createAuditLogDto: CreateAuditLogDto): Promise<AuditLog> {
    try {
      const auditLog = new this.auditLogModel({
        ...createAuditLogDto,
        createdAt: DateTimeHelper.getDatabaseDate(),
        updatedAt: DateTimeHelper.getDatabaseDate(),
      });

      const savedLog = await auditLog.save();
      
      // Log internal para debugging (solo en desarrollo)
      if (process.env.NODE_ENV === 'development') {
        this.logger.debug(`Audit log created: ${savedLog._id?.toString() || 'unknown'}`);
      }

      return savedLog.toObject();
    } catch (error) {
      this.logger.error('Failed to create audit log:', error);
      throw error;
    }
  }

  /**
   * Busca logs de auditoría con filtros y paginación
   */
  async findAuditLogs(queryDto: AuditLogQueryDto): Promise<{
    data: AuditLog[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  }> {
    try {
      const {
        userId,
        cid,
        route,
        method,
        level,
        startDate,
        endDate,
        page = 1,
        limit = 20,
        sortBy = 'createdAt',
        sortOrder = 'desc',
        cavaliIdProceso,
        cavaliResultCode,
        processFlag,
        cavaliStatusCode,
      } = queryDto;

      // Construir filtros
      const filters: FilterQuery<AuditLogDocument> = {};

      if (userId) {
        filters.userId = { $regex: userId, $options: 'i' };
      }

      if (cid) {
        filters.cid = { $regex: cid, $options: 'i' };
      }

      if (route) {
        filters.route = { $regex: route, $options: 'i' };
      }

      if (method) {
        filters.method = method.toUpperCase();
      }

      if (level) {
        filters.level = level;
      }

      if (cavaliIdProceso) {
        filters.cavaliIdProceso = cavaliIdProceso;
      }

      if (cavaliResultCode !== undefined) {
        filters.cavaliResultCode = cavaliResultCode;
      }

      if (processFlag) {
        filters.processFlag = processFlag;
      }

      if (cavaliStatusCode) {
        filters.cavaliStatusCode = cavaliStatusCode;
      }

      // Filtro por fechas - usar DateTimeHelper para manejar zona horaria
      if (startDate || endDate) {
        filters.createdAt = {};
        if (startDate) {
          filters.createdAt.$gte = DateTimeHelper.parseInvoiceDate(startDate);
        }
        if (endDate) {
          filters.createdAt.$lte = DateTimeHelper.endOfDay(endDate).toDate();
        }
      }

      // Calcular skip para paginación
      const skip = (page - 1) * limit;

      // Construir sort
      const sort: Record<string, 1 | -1> = {};
      sort[sortBy] = sortOrder === 'asc' ? 1 : -1;

      // Ejecutar queries en paralelo
      const [rawData, total] = await Promise.all([
        this.auditLogModel
          .find(filters)
          .sort(sort)
          .skip(skip)
          .limit(limit)
          .lean()
          .exec(),
        this.auditLogModel.countDocuments(filters).exec(),
      ]);

      // Parsear JSON stringified fields
      const data = rawData.map(log => this.parseAuditLogJson(log));

      const totalPages = Math.ceil(total / limit);

      return {
        data,
        total,
        page,
        limit,
        totalPages,
      };
    } catch (error) {
      this.logger.error('Failed to find audit logs:', error);
      throw error;
    }
  }

  /**
   * Busca un log de auditoría por ID
   */
  async findAuditLogById(id: string): Promise<AuditLog | null> {
    try {
      const auditLog = await this.auditLogModel.findById(id).lean().exec();
      
      if (auditLog) {
        // Parsear JSON stringified fields para facilitar el uso
        return this.parseAuditLogJson(auditLog);
      }
      
      return auditLog;
    } catch (error) {
      this.logger.error(`Failed to find audit log by ID ${id}:`, error);
      throw error;
    }
  }

  /**
   * Alias para findAuditLogById (compatibilidad con WebhookService)
   */
  async findById(id: string): Promise<AuditLog | null> {
    return this.findAuditLogById(id);
  }

  /**
   * Actualiza un audit log con datos parciales
   */
  async updateAuditLog(id: string, updateData: Partial<CreateAuditLogDto>): Promise<void> {
    try {
      const updateFields: any = {
        ...updateData,
        updatedAt: DateTimeHelper.getDatabaseDate()
      };

      await this.auditLogModel.findByIdAndUpdate(id, updateFields).exec();
    } catch (error) {
      this.logger.error(`Failed to update audit log ${id}:`, error);
      throw error;
    }
  }

  /**
   * Actualiza la respuesta final de un audit log
   */
  async updateAuditLogResponse(id: string, finalResponse: any): Promise<void> {
    try {
      await this.auditLogModel.findByIdAndUpdate(
        id,
        { 
          finalResponse: JSON.stringify(finalResponse),
          updatedAt: DateTimeHelper.getDatabaseDate()
        }
      ).exec();
    } catch (error) {
      this.logger.error(`Failed to update audit log response for ID ${id}:`, error);
      throw error;
    }
  }

  /**
   * Helper para parsear campos JSON stringified
   */
  private parseAuditLogJson(auditLog: any): AuditLog {
    try {
      if (auditLog.clientHeaders && typeof auditLog.clientHeaders === 'string') {
        auditLog.clientHeaders = JSON.parse(auditLog.clientHeaders);
      }
      if (auditLog.clientBody && typeof auditLog.clientBody === 'string') {
        auditLog.clientBody = JSON.parse(auditLog.clientBody);
      }
      if (auditLog.externalRequestHeaders && typeof auditLog.externalRequestHeaders === 'string') {
        auditLog.externalRequestHeaders = JSON.parse(auditLog.externalRequestHeaders);
      }
      if (auditLog.externalRequestBody && typeof auditLog.externalRequestBody === 'string') {
        auditLog.externalRequestBody = JSON.parse(auditLog.externalRequestBody);
      }
      if (auditLog.externalResponse && typeof auditLog.externalResponse === 'string') {
        auditLog.externalResponse = JSON.parse(auditLog.externalResponse);
      }
      if (auditLog.finalResponse && typeof auditLog.finalResponse === 'string') {
        auditLog.finalResponse = JSON.parse(auditLog.finalResponse);
      }
      if (auditLog.metadata && typeof auditLog.metadata === 'string') {
        auditLog.metadata = JSON.parse(auditLog.metadata);
      }
      if (auditLog.cavaliResponseBody && typeof auditLog.cavaliResponseBody === 'string') {
        auditLog.cavaliResponseBody = JSON.parse(auditLog.cavaliResponseBody);
      }
      if (auditLog.cavaliResponseHeaders && typeof auditLog.cavaliResponseHeaders === 'string') {
        auditLog.cavaliResponseHeaders = JSON.parse(auditLog.cavaliResponseHeaders);
      }
    } catch (parseError) {
      this.logger.warn('Error parsing JSON fields in audit log:', parseError);
      // Mantener como string si no se puede parsear
    }
    return auditLog;
  }

  /**
   * Obtiene estadísticas de logs de auditoría
   */
  async getAuditStats(userId?: string): Promise<{
    totalLogs: number;
    logsByLevel: Record<string, number>;
    logsByRoute: Record<string, number>;
    averageResponseTime: number;
    recentActivity: AuditLog[];
  }> {
    try {
      const matchFilter: FilterQuery<AuditLogDocument> = {};
      if (userId) {
        matchFilter.userId = userId;
      }

      // Agregación para obtener estadísticas
      const [stats, recentActivity] = await Promise.all([
        this.auditLogModel.aggregate([
          { $match: matchFilter },
          {
            $group: {
              _id: null,
              totalLogs: { $sum: 1 },
              avgDuration: { $avg: '$totalDuration' },
              levels: { $push: '$level' },
              routes: { $push: '$route' },
            },
          },
        ]),
        this.auditLogModel
          .find(matchFilter)
          .sort({ createdAt: -1 })
          .limit(10)
          .lean()
          .exec(),
      ]);

      const result = stats[0] || {
        totalLogs: 0,
        avgDuration: 0,
        levels: [],
        routes: [],
      };

      // Contar logs por nivel
      const logsByLevel: Record<string, number> = {};
      result.levels.forEach((level: string) => {
        logsByLevel[level] = (logsByLevel[level] || 0) + 1;
      });

      // Contar logs por ruta
      const logsByRoute: Record<string, number> = {};
      result.routes.forEach((route: string) => {
        logsByRoute[route] = (logsByRoute[route] || 0) + 1;
      });

      return {
        totalLogs: result.totalLogs,
        logsByLevel,
        logsByRoute,
        averageResponseTime: Math.round(result.avgDuration || 0),
        recentActivity,
      };
    } catch (error) {
      this.logger.error('Failed to get audit stats:', error);
      throw error;
    }
  }

  /**
   * Elimina logs antiguos (para mantenimiento)
   */
  async cleanOldLogs(daysToKeep: number = 90): Promise<{ deletedCount: number }> {
    try {
      const cutoffDate = DateTimeHelper.subtractTime(DateTimeHelper.now(), daysToKeep, 'days').toDate();

      const result = await this.auditLogModel.deleteMany({
        createdAt: { $lt: cutoffDate },
        level: { $nin: ['error'] }, // Mantener logs de error por más tiempo
      });

      this.logger.log(`Cleaned ${result.deletedCount} old audit logs older than ${daysToKeep} days`);

      return { deletedCount: result.deletedCount };
    } catch (error) {
      this.logger.error('Failed to clean old logs:', error);
      throw error;
    }
  }

  /**
   * Crea un helper para crear logs de manera más sencilla
   */
  createLogBuilder() {
    return new AuditLogBuilder(this);
  }
}

/**
 * Builder pattern para crear logs de auditoría de manera más fluida
 */
export class AuditLogBuilder {
  private readonly logData: Partial<CreateAuditLogDto> = {};
  private readonly startTime: number = DateTimeHelper.now().valueOf();

  constructor(private readonly auditLogService: AuditLogService) {}

  setUser(userId: string): this {
    this.logData.userId = userId;
    return this;
  }

  setCid(cid: string): this {
    this.logData.cid = cid;
    return this;
  }

  setRequest(route: string, method: string, ip: string): this {
    this.logData.route = route;
    this.logData.method = method;
    this.logData.ip = ip;
    return this;
  }

  setRequestType(requestType: RequestType): this {
    this.logData.requestType = requestType;
    return this;
  }

  setProcessFlag(processFlag: ProcessFlag): this {
    this.logData.processFlag = processFlag;
    return this;
  }

  setClientData(headers: Record<string, any>, body: Record<string, any>): this {
    this.logData.clientHeaders = JSON.stringify(this.sanitizeHeaders(headers));
    this.logData.clientBody = JSON.stringify(this.sanitizeBody(body));
    return this;
  }

  setExternalRequest(url: string, headers: Record<string, any>, body: Record<string, any>): this {
    this.logData.forwardedTo = url;
    this.logData.externalRequestHeaders = JSON.stringify(this.sanitizeHeaders(headers));
    this.logData.externalRequestBody = JSON.stringify(this.sanitizeBody(body));
    return this;
  }

  setExternalResponse(status: number, body: any, headers?: Record<string, any>, duration?: number): this {
    const externalResponseData = {
      status,
      body: this.sanitizeBody(body),
      headers: headers ? this.sanitizeHeaders(headers) : undefined,
      duration,
    };
    
    // Convert to JSON stringified for consistency
    this.logData.externalResponse = JSON.stringify(externalResponseData);
    return this;
  }

  setFinalResponse(status: number, body: any, headers?: Record<string, any>): this {
    const finalResponseData = {
      status,
      body: this.sanitizeBody(body),
      headers: headers ? this.sanitizeHeaders(headers) : undefined,
    };
    
    // Convert to JSON stringified
    this.logData.finalResponse = JSON.stringify(finalResponseData);
    return this;
  }

  setLevel(level: AuditLevel): this {
    this.logData.level = level;
    return this;
  }

  setMessage(message: string): this {
    this.logData.message = message;
    return this;
  }

  setState(state: string): this {
    this.logData.state = state;
    return this;
  }

  setMetadata(metadata: Record<string, any>): this {
    // Convert to JSON stringified
    this.logData.metadata = JSON.stringify(metadata);
    return this;
  }

  setError(error: Error): this {
    this.logData.error = {
      name: error.name,
      message: error.message,
      stack: error.stack,
      code: (error as any).code,
    };
    return this;
  }

  setFiles(files: Array<{
    originalName: string;
    s3Key?: string;
    s3Url?: string;
    size: number;
    uploadedAt: Date;
    validationStatus: 'valid' | 'invalid';
    validationErrors?: string[];
  }>): this {
    this.logData.files = files;
    return this;
  }

  setCavaliResponse(idProceso?: number, resultCode?: number, message?: string, statusCode?: number, responseBody?: any, responseHeaders?: Record<string, any>): this {
    this.logData.cavaliIdProceso = idProceso;
    this.logData.cavaliResultCode = resultCode;
    this.logData.cavaliMessage = message;
    this.logData.cavaliStatusCode = statusCode;
    this.logData.cavaliResponseBody = responseBody ? JSON.stringify(responseBody) : undefined;
    this.logData.cavaliResponseHeaders = responseHeaders ? JSON.stringify(this.sanitizeHeaders(responseHeaders)) : undefined;
    return this;
  }

  async save(): Promise<AuditLog> {
    const endTime = DateTimeHelper.now().valueOf();
    this.logData.totalDuration = endTime - this.startTime;
    this.logData.timestamp = DateTimeHelper.getAuditTimestamp();

    // Validar campos requeridos
    if (!this.logData.userId || !this.logData.route || !this.logData.method || 
        !this.logData.ip || !this.logData.finalResponse || !this.logData.level || 
        !this.logData.message) {
      throw new Error('Missing required fields for audit log');
    }

    return this.auditLogService.createAuditLog(this.logData as CreateAuditLogDto);
  }

  /**
   * Sanitiza headers removiendo información sensible
   */
  private sanitizeHeaders(headers: Record<string, any>): Record<string, any> {
    const sanitized = { ...headers };
    
    SENSITIVE_HEADERS.forEach(header => {
      // Verificar tanto en minúsculas como en mayúsculas
      if (sanitized[header]) {
        sanitized[header] = '[REDACTED]';
      }
      if (sanitized[header.toUpperCase()]) {
        sanitized[header.toUpperCase()] = '[REDACTED]';
      }
      // Verificar también en formato capitalizado
      const capitalized = header.charAt(0).toUpperCase() + header.slice(1);
      if (sanitized[capitalized]) {
        sanitized[capitalized] = '[REDACTED]';
      }
    });

    return sanitized;
  }

  /**
   * Sanitiza el body removiendo información sensible
   */
  private sanitizeBody(body: any): any {
    if (!body || typeof body !== 'object') {
      return body;
    }

    const sanitized = { ...body };
    
    SENSITIVE_FIELDS.forEach(field => {
      if (sanitized[field]) {
        sanitized[field] = '[REDACTED]';
      }
      // Verificar también en formato camelCase y snake_case
      const camelCase = field.replace(/_([a-z])/g, (_, letter) => letter.toUpperCase());
      if (sanitized[camelCase]) {
        sanitized[camelCase] = '[REDACTED]';
      }
    });

    return sanitized;
  }
}

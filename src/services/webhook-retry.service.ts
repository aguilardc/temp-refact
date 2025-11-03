import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';
import { WebhookRetry, WebhookRetryDocument } from '../schemas/webhook-retry.schema';
import { DateTimeHelper } from '../common/constants/datetime.constants';

export interface CreateWebhookRetryData {
  auditLogId: string;
  webhookType: string;
  targetEndpoint: string;
  targetMethod?: string;
  payload: any;
  headers?: Record<string, any>;
  maxRetries?: number;
  status?: string;
  retryCount?: number;
  metadata?: {
    sourceIp: string;
    userAgent: string;
    originalRequestId: string;
    priority?: number;
    targetEndpointCalled?: boolean;
    targetEndpointResponse?: any;
    processingFailed?: boolean;
    errorDetails?: any;
  };
}

export interface RetryAttemptResult {
  success: boolean;
  statusCode: number;
  response?: any;
  error?: string;
  responseBody?: any;
  responseHeaders?: Record<string, any>;
  requestBody?: any;
  requestHeaders?: Record<string, any>;
}

@Injectable()
export class WebhookRetryService {
  private readonly logger = new Logger(WebhookRetryService.name);

  constructor(
    @InjectModel(WebhookRetry.name) 
    private readonly webhookRetryModel: Model<WebhookRetryDocument>,
    private readonly httpService: HttpService,
  ) {}

  async createWebhookRetry(data: CreateWebhookRetryData): Promise<WebhookRetryDocument> {
    const webhookRetry = new this.webhookRetryModel({
      ...data,
      targetMethod: data.targetMethod || 'POST',
      retryCount: data.retryCount ?? 0,
      maxRetries: data.maxRetries ?? 3,
      status: data.status ?? 'pending',
      nextRetryAt: data.status === 'completed' ? null : this.calculateNextRetryTime(data.retryCount ?? 0),
      retryHistory: [],
      responseBody: data.metadata?.targetEndpointResponse?.responseBody ?? null,
      responseHeaders: data.metadata?.targetEndpointResponse?.responseHeaders ?? {},
      requestBody: data.metadata?.targetEndpointResponse?.requestBody ?? {},
      requestHeaders: data.headers ?? {},
      statusCode: data.metadata?.targetEndpointResponse?.statusCode ?? 0,
      metadata: {
        ...data.metadata,
        priority: data.metadata?.priority ?? 1,
      },
      createdAt: DateTimeHelper.getDatabaseDate(),
      updatedAt: DateTimeHelper.getDatabaseDate(),
    });

    const result = await webhookRetry.save();
    this.logger.log(`Webhook retry created: ${result._id} for audit log ${data.auditLogId} with status ${data.status ?? 'pending'}`);
    
    return result;
  }

  async getPendingRetries(limit = 10): Promise<WebhookRetryDocument[]> {
    const now = DateTimeHelper.now().toDate();
    
    return this.webhookRetryModel.find({
      status: 'pending',
      nextRetryAt: { $lte: now },
      retryCount: { $lt: '$maxRetries' }
    })
    .sort({ 'metadata.priority': -1, nextRetryAt: 1 })
    .limit(limit)
    .exec();
  }

  async processRetry(retryId: string): Promise<RetryAttemptResult> {
    const retry = await this.webhookRetryModel.findById(retryId);
    if (!retry) {
      throw new Error('Webhook retry not found');
    }

    if (retry.status !== 'pending') {
      throw new Error('Webhook retry is not in pending status');
    }

    await this.updateRetryStatus(retryId, 'processing');
    
    try {
      const result = await this.executeWebhookCall(retry);
      
      if (result.success) {
        await this.markRetryAsCompleted(retryId, result);
        return result;
      } else {
        await this.handleRetryFailure(retryId, result);
        return result;
      }
    } catch (error) {
      const errorResult: RetryAttemptResult = {
        success: false,
        statusCode: 500,
        error: error.message ?? 'Unknown error',
      };
      
      await this.handleRetryFailure(retryId, errorResult);
      return errorResult;
    }
  }

  private async executeWebhookCall(retry: WebhookRetryDocument): Promise<RetryAttemptResult> {
    const method = retry.targetMethod || 'POST';
    const requestBody = method === 'GET' ? undefined : retry.payload;
    const requestHeaders = {
      'Content-Type': 'application/json',
      'User-Agent': 'WebhookRetryService/1.0',
      ...retry.headers,
    };

    try {
      this.logger.log(`Making ${method} request to target endpoint: ${retry.targetEndpoint}`);
      this.logger.debug(`Request headers: ${JSON.stringify(requestHeaders)}`);
      this.logger.debug(`Request body: ${JSON.stringify(requestBody)}`);

      let response;
      
      switch (method.toUpperCase()) {
        case 'GET':
          response = await firstValueFrom(
            this.httpService.get(retry.targetEndpoint, {
              headers: requestHeaders,
              timeout: 30000,
            })
          );
          break;
        case 'PUT':
          response = await firstValueFrom(
            this.httpService.put(retry.targetEndpoint, requestBody, {
              headers: requestHeaders,
              timeout: 30000,
            })
          );
          break;
        case 'PATCH':
          response = await firstValueFrom(
            this.httpService.patch(retry.targetEndpoint, requestBody, {
              headers: requestHeaders,
              timeout: 30000,
            })
          );
          break;
        case 'DELETE':
          response = await firstValueFrom(
            this.httpService.delete(retry.targetEndpoint, {
              headers: requestHeaders,
              timeout: 30000,
            })
          );
          break;
        case 'POST':
        default:
          response = await firstValueFrom(
            this.httpService.post(retry.targetEndpoint, requestBody, {
              headers: requestHeaders,
              timeout: 30000,
            })
          );
          break;
      }

      this.logger.log(`Target endpoint response received: ${response.status} ${response.statusText}`);
      this.logger.debug(`Response headers: ${JSON.stringify(response.headers)}`);
      this.logger.debug(`Response body: ${JSON.stringify(response.data)}`);

      const responseData = {
        requestBody: requestBody ?? {},
        requestHeaders: requestHeaders,
        responseBody: response.data,
        responseHeaders: response.headers,
        statusCode: response.status,
      };

      await this.updateRetryWithResponseData(retry._id.toString(), responseData);

      return {
        success: true,
        statusCode: response.status,
        response: response.data,
        responseBody: response.data,
        responseHeaders: response.headers,
        requestBody: requestBody ?? {},
        requestHeaders: requestHeaders,
      };
    } catch (error) {
      this.logger.error(`Error calling target endpoint: ${error.message}`);
      
      const statusCode = error.response?.status ?? 500;
      const errorMessage = error.response?.data?.message ?? error.message ?? 'HTTP request failed';
      const responseBody = error.response?.data ?? null;
      const responseHeaders = error.response?.headers ?? {};
      
      const errorResponseData = {
        requestBody: requestBody ?? {},
        requestHeaders: requestHeaders,
        responseBody: responseBody,
        responseHeaders: responseHeaders,
        statusCode: statusCode,
      };
      
      await this.updateRetryWithResponseData(retry._id.toString(), errorResponseData);
      
      return {
        success: false,
        statusCode,
        error: errorMessage,
        response: responseBody,
        responseBody: responseBody,
        responseHeaders: responseHeaders,
        requestBody: requestBody ?? {},
        requestHeaders: requestHeaders,
      };
    }
  }

  private async updateRetryWithResponseData(retryId: string, data: {
    requestBody?: any;
    requestHeaders?: Record<string, any>;
    responseBody?: any;
    responseHeaders?: Record<string, any>;
    statusCode?: number;
  }): Promise<void> {
    await this.webhookRetryModel.findByIdAndUpdate(retryId, {
      requestBody: data.requestBody ?? {},
      requestHeaders: data.requestHeaders ?? {},
      responseBody: data.responseBody ?? null,
      responseHeaders: data.responseHeaders ?? {},
      statusCode: data.statusCode ?? 0,
      updatedAt: DateTimeHelper.getDatabaseDate(),
    });
  }

  private async handleRetryFailure(retryId: string, result: RetryAttemptResult): Promise<void> {
    const retry = await this.webhookRetryModel.findById(retryId);
    if (!retry) {
      throw new Error('Webhook retry not found');
    }

    const newRetryCount = retry.retryCount + 1;
    const isMaxRetriesReached = newRetryCount >= retry.maxRetries;

    const retryHistoryEntry = {
      attempt: newRetryCount,
      timestamp: DateTimeHelper.now().toDate(),
      status: 'error' as const,
      error: result.error,
      response: result.response,
      responseBody: result.responseBody,
      responseHeaders: result.responseHeaders,
      requestBody: result.requestBody,
      requestHeaders: result.requestHeaders,
      statusCode: result.statusCode,
    };

    const updateData: any = {
      lastRetryAt: DateTimeHelper.now().toDate(),
      retryCount: newRetryCount,
      lastError: {
        message: result.error,
        statusCode: result.statusCode,
        response: result.response,
      },
      $push: { retryHistory: retryHistoryEntry },
      updatedAt: DateTimeHelper.getDatabaseDate(),
    };

    if (isMaxRetriesReached) {
      updateData.status = 'failed';
    } else {
      updateData.nextRetryAt = this.calculateNextRetryTime(newRetryCount);
    }

    await this.webhookRetryModel.findByIdAndUpdate(retryId, updateData);

    this.logger.log(`Webhook retry ${retryId} ${isMaxRetriesReached ? 'failed permanently' : 'scheduled for retry'}`);
  }

  private async markRetryAsCompleted(retryId: string, result: RetryAttemptResult): Promise<void> {
    const retry = await this.webhookRetryModel.findById(retryId);
    if (!retry) {
      throw new Error('Webhook retry not found');
    }

    const retryHistoryEntry = {
      attempt: retry.retryCount + 1,
      timestamp: DateTimeHelper.now().toDate(),
      status: 'success' as const,
      response: result.response,
      responseBody: result.responseBody,
      responseHeaders: result.responseHeaders,
      requestBody: result.requestBody,
      requestHeaders: result.requestHeaders,
      statusCode: result.statusCode,
    };

    await this.webhookRetryModel.findByIdAndUpdate(retryId, {
      status: 'completed',
      completedAt: DateTimeHelper.now().toDate(),
      lastRetryAt: DateTimeHelper.now().toDate(),
      retryCount: retry.retryCount + 1,
      $push: { retryHistory: retryHistoryEntry },
      updatedAt: DateTimeHelper.getDatabaseDate(),
    });

    this.logger.log(`Webhook retry ${retryId} marked as completed`);
  }

  private async updateRetryStatus(retryId: string, status: string): Promise<void> {
    await this.webhookRetryModel.findByIdAndUpdate(retryId, {
      status,
      updatedAt: DateTimeHelper.getDatabaseDate(),
    });
  }

  private calculateNextRetryTime(retryCount: number): Date {
    const baseDelay = 5000;
    const exponentialDelay = baseDelay * Math.pow(2, retryCount);
    const maxDelay = 300000;
    const delay = Math.min(exponentialDelay, maxDelay);
    
    return DateTimeHelper.now().add(delay, 'millisecond').toDate();
  }

  async getRetryStats(): Promise<{
    total: number;
    pending: number;
    processing: number;
    completed: number;
    failed: number;
    cancelled: number;
  }> {
    const stats = await this.webhookRetryModel.aggregate([
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 }
        }
      }
    ]);

    const result = {
      total: 0,
      pending: 0,
      processing: 0,
      completed: 0,
      failed: 0,
      cancelled: 0,
    };

    stats.forEach(stat => {
      result[stat._id] = stat.count;
      result.total += stat.count;
    });

    return result;
  }

  async getRetriesByAuditLog(auditLogId: string): Promise<WebhookRetryDocument[]> {
    return this.webhookRetryModel.find({ auditLogId }).sort({ createdAt: -1 }).exec();
  }

  async cancelRetry(retryId: string): Promise<void> {
    await this.webhookRetryModel.findByIdAndUpdate(retryId, {
      status: 'cancelled',
      updatedAt: DateTimeHelper.getDatabaseDate(),
    });
  }
} 
import { Controller, Post, Body, Req, UseGuards, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth, ApiHeader } from '@nestjs/swagger';
import { Request } from 'express';
import { WebhookService } from './webhook.service';
import { WebhookConfigService } from '../../services/webhook-config.service';
import { DualAuthGuard } from '../auth/guards/dual-auth.guard';
import { Public } from '../../common/guards/global-jwt.guard';
import { DateTimeHelper, WEBHOOK_MESSAGES, WEBHOOK_PROCESSING } from '../../common/constants';
import { 
  WebhookReceiveResponse, 
  WebhookBackgroundProcessing
} from './interfaces';
import { ApiKeyService } from '../../services/api-key.service';
import { ApiKeyDocument } from '../../schemas/api-key.schema';
import { User } from '../../interfaces/auth.interface';

interface AuthenticatedRequest extends Request {
  authMethod?: 'dual';
  apiKey?: ApiKeyDocument;
  user?: User;
}

@ApiTags('Events')
@Controller('events')
export class WebhookController {
  private readonly apiKeyService: ApiKeyService;

  constructor(
    private readonly webhookService: WebhookService,
    private readonly webhookConfigService: WebhookConfigService,
    apiKeyService: ApiKeyService,
  ) {
    this.apiKeyService = apiKeyService;
  }

  @HttpCode(HttpStatus.OK)
  @Post('receive')
  @Public()  // Excluir de JWT global guard
  @UseGuards(DualAuthGuard)
  @ApiBearerAuth()
  @ApiHeader({
    name: 'Authorization',
    description: 'Basic Auth credentials (REQUIRED)',
    required: true,
    example: 'Basic dXNlcm5hbWU6cGFzc3dvcmQ='
  })
  @ApiHeader({
    name: 'X-API-Key',
    description: 'API Key for authentication (REQUIRED)',
    required: true,
    example: 'your-api-key-here'
  })
  @ApiOperation({ 
    summary: 'Recibir webhook de servicios externos',
    description: 'Endpoint para recibir y procesar webhooks de cualquier servicio externo. Requiere AMBOS métodos de autenticación: Basic Auth en Authorization header Y X-API-Key header. Almacena automáticamente todos los datos recibidos con análisis inteligente del payload.'
  })
  @ApiResponse({ status: 200, description: 'Webhook recibido y procesado exitosamente' })
  @ApiResponse({ status: 401, description: 'No autorizado - Se requieren AMBOS: Basic Auth Y API Key válidos' })
  @ApiResponse({ status: 500, description: 'Error interno del servidor' })
  async receiveWebhook(@Body() body: any, @Req() req: AuthenticatedRequest): Promise<any> {
    let application: string | undefined;
    
    // Con DualAuthGuard, siempre tendremos ambos: req.user Y req.apiKey
    if (req.apiKey) {
      application = req.apiKey.application;
    } else {
      application = 'default';
    }
    
    const webhookConfig = await this.webhookConfigService.getWebhookConfigByTypeAndApplication(application);

    // Validar que existe configuración de webhook
    if (!webhookConfig || !webhookConfig.targetEndpoint) {
      console.warn(`⚠️ No hay configuración de webhook para aplicación: ${application}`);
      console.warn(`⚠️ Se procesará el webhook pero no se enviará a endpoint externo`);
    }

    const webhookLog = await this.webhookService.logWebhookRequest({
      endpoint: req.url,
      method: req.method,
      url: req.url,
      headers: req.headers,
      body,
      query: req.query,
      sourceIp: req.ip,
      userAgent: req.headers['user-agent'],
      timestamp: DateTimeHelper.now().toDate(),
    });

    this.processWebhookInBackground({
      webhookData: {
        headers: req.headers,
        body,
        metadata: {
          ip: req.ip,
          userAgent: req.headers['user-agent'],
        },
      },
      targetEndpoint: webhookConfig?.targetEndpoint,
      logId: webhookLog,
      maxRetries: webhookConfig?.maxRetries,
      targetMethod: webhookConfig?.targetMethod,
      configHeaders: webhookConfig?.headers,
    });

    // Fixing timestamp type issue
    const timestamp = DateTimeHelper.now().toISOString();

    // Updating the message property to use RECEIVED_SUCCESS
    return {
      success: true,
      // status: 200, // Adding the required status property
      // message: WEBHOOK_MESSAGES.RECEIVED_SUCCESS,
      // data: {
      //   receivedAt: timestamp, // Ensure this is a string
      // },
    };
  }

  private processWebhookInBackground(processingData: WebhookBackgroundProcessing): void {
    setTimeout(async () => {
      try {
        await this.webhookService.processWebhookWithRetry(
          processingData.webhookData,
          processingData.targetEndpoint,
          processingData.logId,
          processingData.maxRetries,
          processingData.targetMethod,
          processingData.configHeaders
        );
        
        console.log('************************************************');
        console.log("SENDING TO BACKGROUND PROCESS WITH RETRY SYSTEM");
        console.log('************************************************');
      } catch (error) {
        console.error('Error en procesamiento asíncrono del webhook:', error);
        
        this.handleBackgroundProcessingError(processingData, error);
      }
    }, WEBHOOK_PROCESSING.BACKGROUND_DELAY_MS);
  }

  private async handleBackgroundProcessingError(processingData: WebhookBackgroundProcessing, error: any): Promise<void> {
    try {
      const errorData = {
        originalWebhookData: processingData.webhookData.body,
        originalHeaders: processingData.webhookData.headers,
        targetEndpoint: processingData.targetEndpoint,
        error: {
          message: error.message ?? 'Unknown error',
          name: error.name ?? 'WebhookProcessingError',
          stack: error.stack,
          timestamp: DateTimeHelper.now().toISOString(),
        },
        metadata: {
          sourceIp: processingData.webhookData.metadata?.ip ?? 'unknown',
          userAgent: processingData.webhookData.metadata?.userAgent ?? 'unknown',
          endpoint: processingData.webhookData.metadata?.endpoint ?? 'unknown',
          method: processingData.webhookData.metadata?.method ?? 'unknown',
          processingFailed: true,
          failedAt: DateTimeHelper.now().toISOString(),
        },
      };

      await this.webhookService.createErrorWebhookRetry(
        processingData.webhookData,
        processingData.targetEndpoint,
        processingData.logId,
        processingData.maxRetries,
        errorData,
        processingData.targetMethod,
        processingData.configHeaders
      );

      await this.webhookService.updateWebhookLog(
        processingData.logId,
        'error',
        { errorData, processingFailed: true },
        error
      );

      console.log('************************************************');
      console.log("ERROR HANDLED - DATA SAVED FOR RETRY");
      console.log('************************************************');
    } catch (saveError) {
      console.error('Error al guardar datos de error:', saveError);
    }
  }
}

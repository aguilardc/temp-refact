import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { HttpModule } from '@nestjs/axios';
import { WebhookController } from './webhook.controller';
import { WebhookService } from './webhook.service';
import { WebhookRetryService } from '../../services/webhook-retry.service';
import { WebhookConfigService } from '../../services/webhook-config.service';
import { WebhookRetry, WebhookRetrySchema } from '../../schemas/webhook-retry.schema';
import { WebhookConfig, WebhookConfigSchema } from '../../schemas/webhook-config.schema';
import { AuditLogModule } from '../audit-log.module';
import { ApiKeyModule } from '../api-key.module';
import { AuthModule } from '../auth/auth.module';
import { CavaliErrorsService } from '../../services/cavali-errors.service';
import { InvoiceProcessingModule } from '../invoice-processing.module';
import * as mongoose from 'mongoose';
import { Glosary, GlosarySchema } from '../../schemas/glosary.schema';
import { BusinessFinderService } from '../../services/business-finder.service';
import { ConfigModule } from '@nestjs/config';
import { CavaliModule } from '../cavali/cavali.module';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: WebhookRetry.name, schema: WebhookRetrySchema },
      { name: WebhookConfig.name, schema: WebhookConfigSchema }
    ]),
    MongooseModule.forFeature([
      { name: Glosary.name, schema: GlosarySchema },
    ]),
    HttpModule.register({
      timeout: 30000,
      maxRedirects: 5,
    }),
    AuditLogModule,
    ApiKeyModule,
    AuthModule,
    InvoiceProcessingModule,
    ConfigModule,
    CavaliModule,
  ],
  controllers: [WebhookController],
  providers: [WebhookService, WebhookRetryService, WebhookConfigService, CavaliErrorsService, BusinessFinderService],
  exports: [WebhookService, WebhookRetryService, WebhookConfigService],
})
export class WebhookModule {}

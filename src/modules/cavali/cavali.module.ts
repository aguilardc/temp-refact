import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import { ConfigModule } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';
import { CavaliService } from './cavali.service';
import { InvoiceController } from './invoice.controller';
import { InvoiceService } from './services/invoice.service';
import { InvoiceInformationValidatorService } from './services/invoice-information-validator.service';
import { StartACVValidatorService } from './services/start-acv-validator.service';
import { GetProcessValidatorService } from './services/get-process-validator.service';
import { CavaliHttpService } from './services/cavali-http.service';
import { CavaliAuthService } from './services/cavali-auth.service';
import { InvoiceAdditionalInformation, InvoiceAdditionalInformationSchema } from '../../schemas/invoice-additional-information.schema';
import { InvoiceProcessing, InvoiceProcessingSchema } from '../../schemas/invoice-processing.schema';
import { InvoiceAdditionalInformationService } from '../../services/invoice-additional-information.service';
import { CavaliGetProcessService } from './services/cavali-get-process.service';

import { AuditLogModule } from '../audit-log.module';
import { ValidationModule } from '../../common/validators/validation.module';
import { InvoiceProcessingModule } from '../invoice-processing.module';
import { S3Service } from '../../services/s3.service';
import { InvoiceValidatorService } from '../../services/invoice-validator.service';
import { InvoiceProcessingService } from '../../services/invoice-processing.service';
import { ApiKeyModule } from '../api-key.module';
import { ResponseMapper } from './utils/response-mapper.util';
import { ProcessInvoicesValidatorService } from './services/process-invoices-validator.service';

@Module({
  imports: [
    HttpModule.register({
      timeout: 60000,
      maxRedirects: 5,
    }),
    ConfigModule,
    AuditLogModule,
    ValidationModule,
    InvoiceProcessingModule,
    ApiKeyModule,
    MongooseModule.forFeature([
      { name: InvoiceAdditionalInformation.name, schema: InvoiceAdditionalInformationSchema },
      { name: InvoiceProcessing.name, schema: InvoiceProcessingSchema },
    ]),
  ],
  controllers: [
    InvoiceController,
  ],
  providers: [
    CavaliService,
    InvoiceService,
    InvoiceInformationValidatorService,
    StartACVValidatorService,
    GetProcessValidatorService,
    ProcessInvoicesValidatorService,
    CavaliHttpService,
    CavaliAuthService,
    CavaliGetProcessService,
    ResponseMapper,
    S3Service,
    InvoiceValidatorService,
    InvoiceProcessingService,
    InvoiceAdditionalInformationService,
  ],
  exports: [
    CavaliService,
    InvoiceService,
    CavaliGetProcessService,
  ],
})
export class CavaliModule {}

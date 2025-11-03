import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { InvoiceProcessing, InvoiceProcessingSchema } from '../schemas/invoice-processing.schema';
import { InvoiceProcessingService } from '../services/invoice-processing.service';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: InvoiceProcessing.name, schema: InvoiceProcessingSchema },
    ]),
  ],
  providers: [InvoiceProcessingService],
  exports: [InvoiceProcessingService],
})
export class InvoiceProcessingModule {} 
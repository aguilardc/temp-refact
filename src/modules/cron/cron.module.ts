import { Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { CronService } from './cron.service';
import { InvoiceProcessingModule } from '../invoice-processing.module';
import { CavaliModule } from '../cavali/cavali.module';

@Module({
  imports: [
    ScheduleModule.forRoot(),
    InvoiceProcessingModule,
    CavaliModule,
  ],
  providers: [CronService],
  exports: [CronService],
})
export class CronModule {}

import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression, SchedulerRegistry } from '@nestjs/schedule';
import { InvoiceProcessingService } from '../../services/invoice-processing.service';
import { CronJob } from 'cron';
import { CavaliGetProcessService } from '../cavali/services/cavali-get-process.service';

@Injectable()
export class CronService {
  private readonly logger = new Logger(CronService.name);
  private readonly cronExpression: string;
  private readonly cronJobEnabled: boolean;

  constructor(
    private readonly invoiceProcessingService: InvoiceProcessingService,
    private readonly cavaliGetProcessService: CavaliGetProcessService,
    private readonly schedulerRegistry: SchedulerRegistry,
  ) {
    this.cronExpression = process.env.CRON_EXPRESSION!;
    this.cronJobEnabled = process.env.CRON_JOB_ENABLED === 'true';

    this.addCronJob();
  }

  private addCronJob() {
    const job = new CronJob(this.cronExpression, async () => {
      await this.handleCron();
    });

    this.schedulerRegistry.addCronJob('invoiceProcessingCheck', job);
    job.start();
    this.logger.log(`Cron job 'invoiceProcessingCheck' started with expression: ${this.cronExpression}`);
  }

  async handleCron() {
    if (!this.cronJobEnabled) {
      this.logger.warn('Cron job is disabled. Set CRON_JOB_ENABLED=true to enable it.');
      return;
    }
    this.logger.debug('Cron job started: Checking invoices with completed = false');
    try {
      const invoices = await this.invoiceProcessingService.getIncompletedInvoices();
      this.logger.debug(`Cron job found ${invoices.length} invoices with completed = false`);
      for (let i = 0; i < invoices.length; i++) {
        const invoice = invoices[i];
        this.logger.debug(`Processing invoice #${i + 1}: processNumber=${invoice.processNumber}, state=${invoice.state}, completed=${invoice.completed}`);

        try {
          const response = await this.cavaliGetProcessService.getProcessById(invoice.idProceso);
          this.logger.debug(`Sent get-process request for idProceso=${invoice.idProceso}`);
          this.logger.debug('--- Start of invoice response ---');
          this.logger.debug(`Received response: ${JSON.stringify(response)}`);

          if (response?.response?.Process?.ProcessInvoiceDetail?.Invoice) {
            const invoices = response.response.Process.ProcessInvoiceDetail.Invoice;
            invoices.forEach((inv: any, idx: number) => {
              if (inv.resultCode !== '0000') {
                this.logger.debug(`Invoice #${idx + 1} with ruc=${inv.ruc}, serie=${inv.serie}, numeration=${inv.numeration} has error resultCode=${inv.resultCode}, message=${inv.message}`);
              } else {
                this.logger.debug(`Invoice #${idx + 1} with ruc=${inv.ruc}, serie=${inv.serie}, numeration=${inv.numeration} has success resultCode=${inv.resultCode}, message=${inv.message}`);
              }

            });
          }
          this.logger.debug('--- End of invoice response ---');
        } catch (error) {
          this.logger.error(`Error calling Cavali get-process for idProceso=${invoice.idProceso}:`, error);
        }

      }
    } catch (error) {
      this.logger.error('Error fetching incomplete invoices:', error);
    }
  }
}

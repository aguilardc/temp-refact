import { Injectable, Logger } from '@nestjs/common';
import { CavaliService } from '../cavali.service';

@Injectable()
export class CavaliGetProcessService {
  private readonly logger = new Logger(CavaliGetProcessService.name);

  constructor(private readonly cavaliService: CavaliService) {}

  async getProcessById(idProcess: number): Promise<any> {
    const requestBody = {
      ProcessFilter: {
        idProcess,
      },
    };

    this.logger.debug(`Sending get-process request to Cavali with body: ${JSON.stringify(requestBody)}`);

    try {
      const loginResponse = await this.cavaliService.login();
      const accessToken = loginResponse.data.access_token;

      const response = await this.cavaliService.getProcess(requestBody, accessToken);
      this.logger.debug(`Received response from Cavali get-process: ${JSON.stringify(response)}`);
      return response;
    } catch (error) {
      this.logger.error(`Error calling Cavali get-process for idProcess ${idProcess}:`, error);
      throw error;
    }
  }
}

import { Glosary } from '@/schemas/glosary.schema';
import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';

export interface CavaliError {
  code: string;
  errorMessage: string;
  scenario?: string;
}

@Injectable()
export class CavaliErrorsService {
  private readonly logger = new Logger(CavaliErrorsService.name);

  constructor(
    @InjectModel(Glosary.name)
    private readonly glosaryModel: Model<CavaliError>,
  ) {}

  async findByCode(code: string): Promise<CavaliError | null> {
    try {
      this.logger.log(`Searching for CavaliError with code: ${code}`);
      return await this.glosaryModel.findOne({ code }).exec();
    } catch (error) {
      this.logger.error(`Error while searching for CavaliError with code: ${code}`, error);
      throw error;
    }
  }
}

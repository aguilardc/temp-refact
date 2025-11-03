import { Injectable } from '@nestjs/common';
import { ValidationError } from '../../../common/errors';
import { GetProcessRequestDto } from '../dto/get-process.dto';

@Injectable()
export class GetProcessValidatorService {
  private validateIdProcess(idProcess: number): void {
    if (!idProcess || typeof idProcess !== 'number') {
      throw new ValidationError('El ID del proceso es requerido y debe ser un número');
    }
    if (idProcess <= 0) {
      throw new ValidationError('El ID del proceso debe ser un número positivo');
    }
  }

  validateGetProcessRequest(data: GetProcessRequestDto): GetProcessRequestDto {
    if (!data.ProcessFilter) {
      throw new ValidationError('El campo ProcessFilter es requerido');
    }
    
    this.validateIdProcess(data.ProcessFilter.idProcess);
    
    return data;
  }
} 
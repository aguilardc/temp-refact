import { Controller, Get } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { DateTimeHelper, DATE_FORMATS } from '../common/constants/datetime.constants';

@ApiTags('Hello World')
@Controller()
export class HelloWorldController {
  
  @Get()
  @ApiOperation({ 
    summary: 'Saludo simple',
    description: 'Endpoint que devuelve un saludo "Hola mundo" con fecha y hora de Lima, Perú'
  })
  @ApiResponse({ 
    status: 200, 
    description: 'Saludo exitoso',
    schema: {
      example: {
        message: 'Hola mundo',
        timestamp: '2025-01-14T11:30:00.000-05:00',
        timezone: 'America/Lima',
        status: 'success',
        databaseTimestamp: '2025-01-14T11:30:00.000Z'
      }
    }
  })
  getHelloWorld():any{
    const now = DateTimeHelper.now();
    // Formateamos la hora local de Lima pero con 'Z' al final para mantener el formato de base de datos
    const databaseTimestamp = now.format(DATE_FORMATS.ISO_LOCAL) + 'Z';
    
    return {
      message: 'Hola mundo',
      timestamp: now.format(DATE_FORMATS.ISO_WITH_TIMEZONE), // Para mostrar al usuario con zona horaria
      timezone: 'America/Lima',
      status: 'success',
      toDatabase: now,
      databaseTimestamp: databaseTimestamp // Hora local de Lima pero en formato ISO con Z
    };
  }
}

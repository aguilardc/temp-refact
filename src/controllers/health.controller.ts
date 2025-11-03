import { Controller, Get } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { Public } from '../common/guards/global-jwt.guard';

@ApiTags('Health')
@Controller('health')
export class HealthController {
  @Public()
  @Get()
  @ApiOperation({ 
    summary: 'Health check endpoint',
    description: 'Returns application health status'
  })
  @ApiResponse({ 
    status: 200, 
    description: 'Application is healthy',
    schema: {
      example: {
        success: true,
        status: 200,
        message: 'Service is healthy',
        data: {
          timestamp: '2025-07-24T16:00:00.000Z',
          uptime: 3600,
          version: '1.0.0',
          environment: 'production'
        }
      }
    }
  })
  async getHealth() {
    return {
      success: true,
      status: 200,
      message: 'Service is healthy',
      data: {
        timestamp: new Date().toISOString(),
        uptime: Math.floor(process.uptime()),
        version: process.env.npm_package_version || '1.0.0',
        environment: process.env.NODE_ENV || 'development'
      }
    };
  }
}

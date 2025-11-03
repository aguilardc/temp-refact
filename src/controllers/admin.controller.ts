import { Controller, Get, Post, Param, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { RateLimitInterceptor } from '../common/interceptors/rate-limit.interceptor';
import { JwtAuthGuard } from '../modules/auth/guards/jwt-auth.guard';

@ApiTags('Admin')
@Controller('admin')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class AdminController {
  constructor(private readonly rateLimitInterceptor: RateLimitInterceptor) {}

  @Get('blocked-ips')
  @ApiOperation({ 
    summary: 'Listar IPs bloqueadas',
    description: 'Obtiene la lista de IPs bloqueadas por actividad sospechosa'
  })
  @ApiResponse({ 
    status: 200, 
    description: 'Lista de IPs bloqueadas',
    schema: {
      example: {
        success: true,
        status: 200,
        message: 'IPs bloqueadas obtenidas exitosamente',
        data: {
          blockedIps: [
            {
              ip: '192.168.1.100',
              blockedAt: '2025-07-24T16:00:00.000Z',
              blockedUntil: '2025-07-24T16:15:00.000Z',
              suspiciousAttempts: 5,
              remainingTime: 847
            }
          ],
          totalBlocked: 1
        }
      }
    }
  })
  async getBlockedIps() {
    const blockedIps = this.rateLimitInterceptor.getBlockedIps();
    
    return {
      success: true,
      status: 200,
      message: 'IPs bloqueadas obtenidas exitosamente',
      data: {
        blockedIps,
        totalBlocked: blockedIps.length
      }
    };
  }

  @Post('unblock-ip/:ip')
  @ApiOperation({ 
    summary: 'Desbloquear IP',
    description: 'Desbloquea una IP específica que fue bloqueada por actividad sospechosa'
  })
  @ApiResponse({ 
    status: 200, 
    description: 'IP desbloqueada exitosamente',
    schema: {
      example: {
        success: true,
        status: 200,
        message: 'IP 192.168.1.100 desbloqueada exitosamente',
        data: {
          ip: '192.168.1.100',
          unblocked: true,
          unblockedAt: '2025-07-24T16:05:00.000Z'
        }
      }
    }
  })
  async unblockIp(@Param('ip') ip: string) {
    const unblocked = this.rateLimitInterceptor.unblockIp(ip);
    
    if (!unblocked) {
      return {
        success: false,
        status: 404,
        message: `IP ${ip} no estaba bloqueada`,
        data: null
      };
    }
    
    return {
      success: true,
      status: 200,
      message: `IP ${ip} desbloqueada exitosamente`,
      data: {
        ip,
        unblocked: true,
        unblockedAt: new Date().toISOString()
      }
    };
  }

  @Get('security-stats')
  @ApiOperation({ 
    summary: 'Estadísticas de seguridad',
    description: 'Obtiene estadísticas de seguridad y rate limiting'
  })
  @ApiResponse({ 
    status: 200, 
    description: 'Estadísticas de seguridad',
    schema: {
      example: {
        success: true,
        status: 200,
        message: 'Estadísticas de seguridad obtenidas exitosamente',
        data: {
          totalBlockedIps: 3,
          activeConnections: 25,
          suspiciousActivity: 8,
          rateLimitViolations: 12
        }
      }
    }
  })
  async getSecurityStats() {
    const stats = this.rateLimitInterceptor.getSecurityStats();
    
    return {
      success: true,
      status: 200,
      message: 'Estadísticas de seguridad obtenidas exitosamente',
      data: stats
    };
  }
}

import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { Request } from 'express';
import { SecurityConfigService } from '../config/security.config';

interface RateLimitEntry {
  count: number;
  resetTime: number;
}

interface SuspiciousActivityEntry {
  count: number;
  resetTime: number;
  blocked: boolean;
  blockedUntil?: number;
}

@Injectable()
export class RateLimitInterceptor implements NestInterceptor {
  private readonly store = new Map<string, RateLimitEntry>();
  private readonly suspiciousStore = new Map<string, SuspiciousActivityEntry>();
  
  // Configuración desde SecurityConfigService
  private readonly config = SecurityConfigService.getConfig();

  constructor() {
    // Log de configuración al iniciar
    SecurityConfigService.logConfiguration();
  }

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const request = context.switchToHttp().getRequest<Request>();
    const clientIp = this.getClientIp(request);
    const isAuthenticated = this.isAuthenticated(request);
    
    console.log(`🔍 INTERCEPTOR EJECUTÁNDOSE:`);
    console.log(`   - URL: ${request.method} ${request.url}`);
    console.log(`   - IP: ${clientIp}`);
    console.log(`   - Autenticado: ${isAuthenticated}`);
    
    // Verificar si la IP está bloqueada por comportamiento sospechoso
    if (this.isIpBlocked(clientIp)) {
      const blockedEntry = this.suspiciousStore.get(`suspicious_${clientIp}`);
      const remainingTime = blockedEntry?.blockedUntil ? Math.ceil((blockedEntry.blockedUntil - Date.now()) / 1000) : 0;
      
      throw new HttpException(
        {
          success: false,
          message: 'IP bloqueada por actividad sospechosa',
          status: 429,
          data: null,
          error: {
            type: 'IpBlocked',
            details: [
              'Su IP ha sido bloqueada por múltiples intentos a endpoints inexistentes',
              `Tiempo restante de bloqueo: ${remainingTime} segundos`,
              'Contacte al administrador si considera que esto es un error'
            ],
            blockedUntil: blockedEntry?.blockedUntil,
            remainingTime
          }
        },
        HttpStatus.TOO_MANY_REQUESTS
      );
    }
    
    // Endpoints públicos que no requieren rate limiting estricto
    const publicEndpoints = ['/health', '/docs', '/api-docs'];
    const isPublicEndpoint = publicEndpoints.some(endpoint => 
      request.url.startsWith(endpoint)
    );

    // Si no está autenticado y no es endpoint público, rastrear como potencialmente sospechoso
    if (!isAuthenticated && !isPublicEndpoint) {
      this.trackPotentialSuspiciousActivity(clientIp, request.url, request.method);
    }

    if (isPublicEndpoint) {
      return next.handle();
    }

    const key = `${clientIp}:${isAuthenticated ? 'auth' : 'unauth'}`;
    const limit = isAuthenticated ? this.config.rateLimitAuthenticated : this.config.rateLimitUnauthenticated;
    const now = Date.now();

    // Limpiar entradas expiradas
    this.cleanExpiredEntries(now);

    const entry = this.store.get(key);

    if (!entry || now > entry.resetTime) {
      // Nueva ventana de tiempo
      this.store.set(key, {
        count: 1,
        resetTime: now + this.config.rateLimitWindowMs,
      });
      return next.handle();
    }

    if (entry.count >= limit) {
      const resetIn = Math.ceil((entry.resetTime - now) / 1000);
      throw new HttpException(
        {
          success: false,
          message: 'Límite de requests excedido',
          status: 429,
          data: null,
          error: {
            type: 'RateLimitExceeded',
            details: [
              `Máximo ${limit} requests por minuto ${isAuthenticated ? 'para usuarios autenticados' : 'sin autenticación'}`,
              `Intenta nuevamente en ${resetIn} segundos`
            ],
            resetIn,
            limit,
            authenticated: isAuthenticated
          }
        },
        HttpStatus.TOO_MANY_REQUESTS
      );
    }

    // Incrementar contador
    entry.count++;
    this.store.set(key, entry);

    return next.handle();
  }

  private getClientIp(request: Request): string {
    const forwardedFor = request.headers['x-forwarded-for'];
    const realIp = request.headers['x-real-ip'];
    const clientIp = request.socket?.remoteAddress;

    if (forwardedFor) {
      return Array.isArray(forwardedFor) ? forwardedFor[0] : forwardedFor.split(',')[0];
    }
    if (realIp) {
      return Array.isArray(realIp) ? realIp[0] : realIp;
    }
    return clientIp || 'unknown';
  }

  private isAuthenticated(request: Request): boolean {
    const authHeader = request.headers.authorization;
    const apiKey = request.headers['x-api-key'];
    
    // Verificar si tiene token JWT o API key
    return !!(authHeader?.startsWith('Bearer ') || apiKey);
  }

  private cleanExpiredEntries(now: number): void {
    for (const [key, entry] of this.store.entries()) {
      if (now > entry.resetTime) {
        this.store.delete(key);
      }
    }
    
    // Limpiar entradas de actividad sospechosa expiradas
    for (const [key, entry] of this.suspiciousStore.entries()) {
      if (entry.blocked && entry.blockedUntil && now > entry.blockedUntil) {
        this.suspiciousStore.delete(key);
      } else if (!entry.blocked && now > entry.resetTime) {
        this.suspiciousStore.delete(key);
      }
    }
  }

  private isIpBlocked(clientIp: string): boolean {
    const suspiciousKey = `suspicious_${clientIp}`;
    const entry = this.suspiciousStore.get(suspiciousKey);
    
    console.log(`🔍 Verificando bloqueo para IP ${clientIp}:`);
    console.log(`   - Entry existe: ${!!entry}`);
    console.log(`   - Entry blocked: ${entry?.blocked}`);
    console.log(`   - Entry count: ${entry?.count}`);
    console.log(`   - Current time: ${Date.now()}`);
    console.log(`   - Blocked until: ${entry?.blockedUntil}`);
    
    if (!entry || !entry.blocked) {
      console.log(`   - Resultado: NO BLOQUEADA (entry.blocked = ${entry?.blocked})`);
      return false;
    }
    
    const now = Date.now();
    if (entry.blockedUntil && now > entry.blockedUntil) {
      // El bloqueo ha expirado
      this.suspiciousStore.delete(suspiciousKey);
      console.log(`🔓 IP ${clientIp} desbloqueada automáticamente (tiempo de bloqueo expirado)`);
      return false;
    }
    
    // Log cuando una IP bloqueada intenta acceder
    const remainingTime = entry.blockedUntil ? Math.ceil((entry.blockedUntil - now) / 1000) : 0;
    console.log(`🚫 IP ${clientIp} está bloqueada - ${remainingTime} segundos restantes`);
    console.log(`   - Resultado: BLOQUEADA`);
    
    return true;
  }

  // Método público para ser llamado desde el AllExceptionsFilter (404s)
  public trackSuspiciousActivity(clientIp: string): void {
    const suspiciousKey = `suspicious_${clientIp}`;
    const now = Date.now();
    
    let entry = this.suspiciousStore.get(suspiciousKey);
    
    if (!entry || now > entry.resetTime) {
      // Nueva ventana de tiempo para actividad sospechosa
      entry = {
        count: 1,
        resetTime: now + this.config.rateLimitWindowMs,
        blocked: false
      };
    } else {
      entry.count++;
    }
    
    // Log del progreso hacia el bloqueo
    console.log(`IP ${clientIp}: ${entry.count}/${this.config.suspiciousActivityLimit} intentos sospechosos`);
    
    // Si excede el límite de actividad sospechosa, bloquear IP
    if (entry.count >= this.config.suspiciousActivityLimit && !entry.blocked) {
      entry.blocked = true;
      entry.blockedUntil = now + this.config.ipBlockDurationMs;
      
      console.warn(`🚫 IP ${clientIp} BLOQUEADA por actividad sospechosa (${entry.count} intentos a endpoints no existentes)`);
      console.warn(`   Bloqueada hasta: ${new Date(entry.blockedUntil).toLocaleString()}`);
    }
    
    this.suspiciousStore.set(suspiciousKey, entry);
  }

  // Método específico para endpoints de API (más agresivo)
  public trackApiEndpointActivity(clientIp: string, url: string, method: string): void {
    const suspiciousKey = `suspicious_${clientIp}`;
    const now = Date.now();
    
    let entry = this.suspiciousStore.get(suspiciousKey);
    
    if (!entry || now > entry.resetTime) {
      // Nueva ventana de tiempo para actividad sospechosa
      entry = {
        count: 2, // Empezar con 2 porque es más sospechoso un endpoint de API
        resetTime: now + this.config.rateLimitWindowMs,
        blocked: false
      };
    } else {
      entry.count += 2; // Incrementar por 2 para endpoints de API
    }
    
    // Límite más bajo para endpoints de API (más estricto)
    const apiLimit = Math.max(3, Math.floor(this.config.suspiciousActivityLimit * 0.6)); // 60% del límite normal, mínimo 3
    
    if (entry.count >= apiLimit && !entry.blocked) {
      entry.blocked = true;
      entry.blockedUntil = now + this.config.ipBlockDurationMs;
      
      console.warn(`IP ${clientIp} bloqueada por intentos a endpoints de API inexistentes (${entry.count} puntos): ${method} ${url}`);
    }
    
    this.suspiciousStore.set(suspiciousKey, entry);
    
    // Log cada intento a endpoint de API
    console.log(`Intento a endpoint API inexistente desde IP ${clientIp}: ${method} ${url} (${entry.count}/${apiLimit} puntos)`);
  }

  // Método para rastrear actividad potencialmente sospechosa (requests sin auth a endpoints existentes)
  private trackPotentialSuspiciousActivity(clientIp: string, url: string, method: string): void {
    // Solo si está habilitado en configuración
    if (!this.config.enablePatternDetection) {
      return;
    }

    const suspiciousKey = `suspicious_${clientIp}`;
    const now = Date.now();
    
    // Patrones que pueden indicar reconocimiento o ataques
    const suspiciousPatterns = [
      /admin/i,
      /config/i,
      /backup/i,
      /\.env/i,
      /\.git/i,
      /wp-admin/i,
      /wp-login/i,
      /phpmyadmin/i,
      /console/i,
      /dashboard/i,
      /api\/v\d/i,
      /test/i,
      /debug/i,
      /dev/i
    ];

    // Métodos sospechosos en endpoints normales
    const suspiciousMethods = ['OPTIONS', 'HEAD', 'TRACE'];
    
    const isSuspiciousUrl = suspiciousPatterns.some(pattern => pattern.test(url));
    const isSuspiciousMethod = suspiciousMethods.includes(method);
    
    // Solo contar como sospechoso si coincide con patrones conocidos
    if (isSuspiciousUrl || isSuspiciousMethod) {
      let entry = this.suspiciousStore.get(suspiciousKey);
      
      if (!entry || now > entry.resetTime) {
        entry = {
          count: 1,
          resetTime: now + this.config.rateLimitWindowMs,
          blocked: false
        };
      } else {
        entry.count++;
      }
      
      // Límite más alto para actividad potencial vs confirmada (404s)
      const potentialLimit = this.config.suspiciousActivityLimit * this.config.patternDetectionMultiplier;
      
      if (entry.count >= potentialLimit && !entry.blocked) {
        entry.blocked = true;
        entry.blockedUntil = now + this.config.ipBlockDurationMs;
        
        console.warn(`IP ${clientIp} bloqueada por patrones de reconocimiento (${entry.count} intentos sospechosos): ${method} ${url}`);
      }
      
      this.suspiciousStore.set(suspiciousKey, entry);
      
      // Log para debugging (cada 3 intentos)
      if (entry.count % 3 === 0) {
        console.log(`Actividad potencialmente sospechosa desde IP ${clientIp}: ${method} ${url} (${entry.count}/${potentialLimit})`);
      }
    }
  }

  // Métodos para administración
  public getBlockedIps(): Array<{
    ip: string;
    blockedAt: string;
    blockedUntil: string;
    suspiciousAttempts: number;
    remainingTime: number;
  }> {
    const now = Date.now();
    const blockedIps: Array<any> = [];

    for (const [key, entry] of this.suspiciousStore.entries()) {
      if (entry.blocked && entry.blockedUntil && now < entry.blockedUntil) {
        const ip = key.replace('suspicious_', '');
        const remainingTime = Math.ceil((entry.blockedUntil - now) / 1000);
        
        blockedIps.push({
          ip,
          blockedAt: new Date(entry.blockedUntil - this.config.ipBlockDurationMs).toISOString(),
          blockedUntil: new Date(entry.blockedUntil).toISOString(),
          suspiciousAttempts: entry.count,
          remainingTime
        });
      }
    }

    return blockedIps;
  }

  public unblockIp(ip: string): boolean {
    const suspiciousKey = `suspicious_${ip}`;
    const entry = this.suspiciousStore.get(suspiciousKey);
    
    if (entry && entry.blocked) {
      this.suspiciousStore.delete(suspiciousKey);
      console.log(`IP ${ip} desbloqueada manualmente por administrador`);
      return true;
    }
    
    return false;
  }

  public getSecurityStats(): {
    totalBlockedIps: number;
    activeConnections: number;
    suspiciousActivity: number;
    rateLimitViolations: number;
  } {
    const now = Date.now();
    let totalBlocked = 0;
    let suspiciousActivity = 0;
    let activeConnections = 0;

    // Contar IPs bloqueadas
    for (const [, entry] of this.suspiciousStore.entries()) {
      if (entry.blocked && entry.blockedUntil && now < entry.blockedUntil) {
        totalBlocked++;
      } else if (!entry.blocked) {
        suspiciousActivity++;
      }
    }

    // Contar conexiones activas (rate limiting)
    for (const [, entry] of this.store.entries()) {
      if (now < entry.resetTime) {
        activeConnections++;
      }
    }

    return {
      totalBlockedIps: totalBlocked,
      activeConnections,
      suspiciousActivity,
      rateLimitViolations: activeConnections // Simplificado por ahora
    };
  }
}

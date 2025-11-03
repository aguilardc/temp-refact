import {
  ExecutionContext,
  Injectable,
  UnauthorizedException,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthGuard } from '@nestjs/passport';
import { Request } from 'express';

export const IS_PUBLIC_KEY = 'isPublic';
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);

@Injectable()
export class GlobalJwtGuard extends AuthGuard('jwt') {
  constructor(private readonly reflector: Reflector) {
    super();
  }

  canActivate(context: ExecutionContext) {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isPublic) {
      return true;
    }

    return super.canActivate(context);
  }

  handleRequest(err: any, user: any, info: any, context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<Request>();
    
    // Endpoints públicos específicos que no requieren autenticación
    const publicEndpoints = [
      '/auth/login',
      '/auth/refresh',
      '/health',
      '/docs',
      '/api-docs',
      '/webhook/receive'  // Webhook endpoint usa su propio sistema de autenticación
    ];

    const isPublicEndpoint = publicEndpoints.some(endpoint => 
      request.url.startsWith(endpoint)
    );

    if (isPublicEndpoint) {
      return user || {};
    }

    // Si hay error de JWT o no hay usuario, lanzar excepción
    if (err || !user) {
      throw err || new UnauthorizedException('Token JWT requerido para acceder a este endpoint');
    }

    return user;
  }
}

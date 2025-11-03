import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';
import { HttpModule } from '@nestjs/axios';
import { APP_INTERCEPTOR, APP_FILTER, APP_GUARD } from '@nestjs/core';
import { ThrottlerModule } from '@nestjs/throttler';

import { DatabaseConfig } from './config/database.config';
import { CavaliModule } from './modules/cavali/cavali.module';
import { AuthModule } from './modules/auth/auth.module';
import { WebhookModule } from './modules/webhook/webhook.module';
import { InvoiceProcessingModule } from './modules/invoice-processing.module';
import { ApiKeyModule } from './modules/api-key.module';
import { AuditLogModule } from './modules/audit-log.module';
import { CronModule } from './modules/cron/cron.module';
import { ResponseInterceptor } from './common/response.interceptor';
import { AllExceptionsFilter } from './common/all-exceptions.filter';
import { RequestLoggingInterceptor, RateLimitInterceptor } from './common/interceptors';
import { GlobalJwtGuard } from './common/guards';
import { HealthController } from './controllers/health.controller';
import { AdminController } from './controllers/admin.controller';
import { HelloWorldController } from './controllers/hello-world.controller';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
    }),
    
    // Throttler para rate limiting adicional
    ThrottlerModule.forRoot([{
      ttl: 60000, // 1 minuto
      limit: 100, // límite base
    }]),
    
    MongooseModule.forRootAsync({
      useClass: DatabaseConfig,
      inject: [DatabaseConfig],
    }),
    
    HttpModule.register({
      timeout: 10000,
      maxRedirects: 5,
    }),
    
    CavaliModule,
    AuthModule,
    WebhookModule,
    InvoiceProcessingModule,
    ApiKeyModule,
    AuditLogModule,
    CronModule,
  ],
  controllers: [HealthController, AdminController, HelloWorldController],
  providers: [
    DatabaseConfig,
    // RateLimitInterceptor como servicio singleton
    RateLimitInterceptor,
    // Global JWT Guard para autenticación en todos los endpoints
    {
      provide: APP_GUARD,
      useClass: GlobalJwtGuard,
    },
    // Rate limiting interceptor (ejecuta primero)
    {
      provide: APP_INTERCEPTOR,
      useExisting: RateLimitInterceptor,
    },
    // Request logging interceptor
    {
      provide: APP_INTERCEPTOR,
      useClass: RequestLoggingInterceptor,
    },
    // Response interceptor (ejecuta último)
    {
      provide: APP_INTERCEPTOR,
      useClass: ResponseInterceptor,
    },
    // Exception filter global
    {
      provide: APP_FILTER,
      useClass: AllExceptionsFilter,
    },
  ],
})
export class AppModule {}

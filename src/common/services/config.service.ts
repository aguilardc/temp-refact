import { Injectable } from '@nestjs/common';
import { ConfigService as NestConfigService } from '@nestjs/config';
import { Configuration } from '../interfaces/base.interfaces';
import { 
  APP_CONFIG, 
  ENVIRONMENTS, 
  CAVALI_CONFIG, 
  CAVALI_ENV_VARS,
  SECURITY_CONFIG 
} from '../constants';

@Injectable()
export class AppConfigService {
  constructor(private readonly configService: NestConfigService) {}

  get environment(): string {
    return this.configService.get<string>('NODE_ENV', ENVIRONMENTS.DEVELOPMENT);
  }

  get isDevelopment(): boolean {
    return this.environment === ENVIRONMENTS.DEVELOPMENT;
  }

  get isProduction(): boolean {
    return this.environment === ENVIRONMENTS.PRODUCTION;
  }

  get isStaging(): boolean {
    return this.environment === ENVIRONMENTS.STAGING;
  }

  get isTest(): boolean {
    return this.environment === ENVIRONMENTS.TEST;
  }

  get port(): number {
    return this.configService.get<number>('PORT', APP_CONFIG.PORT);
  }

  get appName(): string {
    return this.configService.get<string>('APP_NAME', APP_CONFIG.NAME);
  }

  get appVersion(): string {
    return this.configService.get<string>('APP_VERSION', APP_CONFIG.VERSION);
  }

  get apiPrefix(): string {
    return this.configService.get<string>('API_PREFIX', APP_CONFIG.PREFIX);
  }

  get corsOrigins(): string[] {
    const origins = this.configService.get<string>('CORS_ORIGINS');
    return origins ? origins.split(',') : [...APP_CONFIG.CORS_ORIGINS];
  }

  get databaseUrl(): string {
    return this.configService.get<string>('DATABASE_URL', 'mongodb://localhost:27017/cavali-integration');
  }

  get databaseName(): string {
    return this.configService.get<string>('DATABASE_NAME', 'cavali-integration');
  }

  get jwtSecret(): string {
    const secret = this.configService.get<string>('JWT_SECRET');
    if (!secret && this.isProduction) {
      throw new Error('JWT_SECRET is required in production environment');
    }
    return secret || 'default-jwt-secret-for-development';
  }

  get jwtExpiration(): string {
    return this.configService.get<string>('JWT_EXPIRATION', SECURITY_CONFIG.JWT_EXPIRATION);
  }

  get apiKeyHeader(): string {
    return this.configService.get<string>('API_KEY_HEADER', SECURITY_CONFIG.API_KEY_HEADER);
  }

  get s3BucketName(): string {
    const bucket = this.configService.get<string>('S3_BUCKET_NAME');
    if (!bucket) {
      throw new Error('S3_BUCKET_NAME is required');
    }
    return bucket;
  }

  get s3Region(): string {
    return this.configService.get<string>('S3_REGION', 'us-east-1');
  }

  get s3AccessKeyId(): string {
    const accessKey = this.configService.get<string>('S3_ACCESS_KEY_ID');
    if (!accessKey) {
      throw new Error('S3_ACCESS_KEY_ID is required');
    }
    return accessKey;
  }

  get s3SecretAccessKey(): string {
    const secretKey = this.configService.get<string>('S3_SECRET_ACCESS_KEY');
    if (!secretKey) {
      throw new Error('S3_SECRET_ACCESS_KEY is required');
    }
    return secretKey;
  }

  get cavaliBaseUrl(): string {
    return this.configService.get<string>(
      CAVALI_ENV_VARS.BASE_URL, 
      this.isProduction ? CAVALI_CONFIG.ENVIRONMENTS.PRODUCTION : CAVALI_CONFIG.ENVIRONMENTS.QAE
    );
  }

  get cavaliApiKey(): string {
    const apiKey = this.configService.get<string>(CAVALI_ENV_VARS.API_KEY);
    if (!apiKey) {
      throw new Error('CAVALI_API_KEY is required');
    }
    return apiKey;
  }

  get cavaliClientId(): string {
    const clientId = this.configService.get<string>(CAVALI_ENV_VARS.CLIENT_ID);
    if (!clientId) {
      throw new Error('CAVALI_CLIENT_ID is required');
    }
    return clientId;
  }

  get cavaliClientSecret(): string {
    const clientSecret = this.configService.get<string>(CAVALI_ENV_VARS.CLIENT_SECRET);
    if (!clientSecret) {
      throw new Error('CAVALI_CLIENT_SECRET is required');
    }
    return clientSecret;
  }

  get cavaliTimeout(): number {
    return this.configService.get<number>(CAVALI_ENV_VARS.TIMEOUT, CAVALI_CONFIG.TIMEOUT);
  }

  get cavaliRetryAttempts(): number {
    return this.configService.get<number>(CAVALI_ENV_VARS.RETRY_ATTEMPTS, CAVALI_CONFIG.RETRY_ATTEMPTS);
  }

  get redisUrl(): string {
    return this.configService.get<string>('REDIS_URL', 'redis://localhost:6379');
  }

  get logLevel(): string {
    return this.configService.get<string>('LOG_LEVEL', this.isDevelopment ? 'debug' : 'info');
  }

  get rateLimitWindow(): number {
    return this.configService.get<number>('RATE_LIMIT_WINDOW', SECURITY_CONFIG.RATE_LIMIT_WINDOW);
  }

  get rateLimitMaxRequests(): number {
    return this.configService.get<number>('RATE_LIMIT_MAX_REQUESTS', SECURITY_CONFIG.RATE_LIMIT_MAX_REQUESTS);
  }

  getConfiguration(): Configuration {
    return {
      app: {
        name: this.appName,
        version: this.appVersion,
        environment: this.environment,
        port: this.port,
      },
      database: {
        url: this.databaseUrl,
        name: this.databaseName,
      },
      s3: {
        bucket: this.s3BucketName,
        region: this.s3Region,
      },
      cavali: {
        baseUrl: this.cavaliBaseUrl,
        timeout: this.cavaliTimeout,
      },
      security: {
        jwtSecret: this.jwtSecret,
        apiKeyHeader: this.apiKeyHeader,
      },
    };
  }

  validateConfiguration(): void {
    const requiredEnvVars = [
      'DATABASE_URL',
      'S3_BUCKET_NAME',
      'S3_ACCESS_KEY_ID',
      'S3_SECRET_ACCESS_KEY',
      'CAVALI_API_KEY',
      'CAVALI_CLIENT_ID',
      'CAVALI_CLIENT_SECRET',
    ];

    if (this.isProduction) {
      requiredEnvVars.push('JWT_SECRET');
    }

    const missing = requiredEnvVars.filter(envVar => !this.configService.get(envVar));
    
    if (missing.length > 0) {
      throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
    }
  }
} 
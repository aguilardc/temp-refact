export interface BaseEntity {
  id: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface BaseResponse<T = any> {
  success: boolean;
  status: number;
  message: string;
  data?: T;
  errors?: string[];
  timestamp?: string;
}

export interface PaginatedResponse<T = any> extends BaseResponse<T[]> {
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNext: boolean;
    hasPrevious: boolean;
  };
}

export interface PaginationParams {
  page?: number;
  limit?: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export interface FilterParams {
  search?: string;
  startDate?: string;
  endDate?: string;
  status?: string;
  category?: string;
}

export interface QueryParams extends PaginationParams, FilterParams {}

export interface BaseError {
  code: string;
  message: string;
  details?: any;
  timestamp: string;
  path?: string;
  method?: string;
}

export interface ValidationError extends BaseError {
  field?: string;
  value?: any;
  constraints?: string[];
}

export interface BusinessError extends BaseError {
  businessRule: string;
  context?: Record<string, any>;
}

export interface SystemError extends BaseError {
  stack?: string;
  cause?: Error;
}

export interface ApiMetadata {
  version: string;
  environment: string;
  requestId: string;
  processingTime: number;
  userAgent?: string;
  ipAddress?: string;
}

export interface HealthCheck {
  status: 'healthy' | 'unhealthy' | 'degraded';
  timestamp: string;
  uptime: number;
  version: string;
  environment: string;
  services: {
    database: ServiceStatus;
    s3: ServiceStatus;
    cavali: ServiceStatus;
    redis?: ServiceStatus;
  };
}

export interface ServiceStatus {
  status: 'healthy' | 'unhealthy' | 'degraded';
  responseTime?: number;
  lastChecked: string;
  error?: string;
}

export interface Configuration {
  app: {
    name: string;
    version: string;
    environment: string;
    port: number;
  };
  database: {
    url: string;
    name: string;
  };
  s3: {
    bucket: string;
    region: string;
  };
  cavali: {
    baseUrl: string;
    timeout: number;
  };
  security: {
    jwtSecret: string;
    apiKeyHeader: string;
  };
} 
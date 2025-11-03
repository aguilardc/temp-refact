export interface IntegrationConfig {
  tokenUrl: string;
  baseUrl: string;
  apiKey: string;
  timeout: number;
  retryAttempts: number;
  retryDelay: number;
}

export interface IntegrationHeaders {
  [key: string]: string;
}

export interface IntegrationRequest<T = any> {
  endpoint: string;
  method: 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH';
  data?: T;
  headers?: IntegrationHeaders;
  params?: Record<string, any>;
}

export interface IntegrationResponse<T = any> {
  success: boolean;
  data: T;
  status: number;
  message: string;
  headers?: IntegrationHeaders;
  duration?: number;
}

export interface IntegrationError {
  code: string;
  message: string;
  status: number;
  details?: any;
  timestamp: string;
} 
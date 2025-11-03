/**
 * Interfaces para estandarizar las peticiones HTTP a Cavali
 */

export interface CavaliRequestConfig {
  endpoint: string;
  method: 'GET' | 'POST' | 'PUT' | 'DELETE';
  data?: any;
  accessToken?: string;
  requiresAuth?: boolean;
  validator?: (data: any) => any;
  logMessage?: string;
}

export interface CavaliResponse<T = any> {
  success: boolean;
  data: T;
  status: number;
  message: string;
  rawResponse: any;
}

export interface CavaliAuthTokens {
  accessToken: string;
  expiresAt?: Date;
}

export interface CavaliRequestMetrics {
  startTime: number;
  duration?: number;
  endpoint: string;
  method: string;
  success: boolean;
}

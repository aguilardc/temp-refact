import { HttpStatusCode } from './http-status-codes';

export interface ApiResponse<T = any> {
  success: boolean;
  data: T | null;
  status: number;
  message: string;
  error?: any;
}

export function handleSuccess<T = any>(data: T, message = 'OK', status = HttpStatusCode.OK): ApiResponse<T> {
  return {
    success: true,
    data,
    status,
    message,
  };
}

export function handleError(message: string, status = HttpStatusCode.INTERNAL_SERVER_ERROR, error?: any): ApiResponse<null> {
  return {
    success: false,
    data: null,
    status,
    message,
    error,
  };
}

import { HttpStatusCode } from './http-status-codes';

export class ApiError extends Error {
  constructor(
    public readonly message: string,
    public readonly status: HttpStatusCode = HttpStatusCode.INTERNAL_SERVER_ERROR,
    public readonly error?: any
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export class CavaliError extends ApiError {
  constructor(message: string, status: HttpStatusCode, error?: any) {
    super(message, status, error);
    this.name = 'CavaliError';
  }
}

export class AuthError extends ApiError {
  constructor(message: string, status: HttpStatusCode = HttpStatusCode.UNAUTHORIZED, error?: any) {
    super(message, status, error);
    this.name = 'AuthError';
  }
}

export class ValidationError extends ApiError {
  constructor(message: string, error?: any) {
    super(message, HttpStatusCode.BAD_REQUEST, error);
    this.name = 'ValidationError';
  }
}

export const APP_CONFIG = {
  NAME: 'Cavali Integration Mediator',
  VERSION: '1.0.0',
  DESCRIPTION: 'API mediator for Cavali integrations',
  PREFIX: 'api/v1',
  PORT: 3000,
  CORS_ORIGINS: ['http://localhost:3000', 'https://localhost:3000'],
} as const;

export const ENVIRONMENTS = {
  DEVELOPMENT: 'development',
  PRODUCTION: 'production',
  STAGING: 'staging',
  TEST: 'test',
} as const;

export const FILE_UPLOAD_LIMITS = {
  MAX_FILE_SIZE: 5 * 1024 * 1024, // 5MB
  MAX_FILES_PER_REQUEST: 10,
  MAX_TOTAL_SIZE: 50 * 1024 * 1024, // 50MB
  ALLOWED_MIME_TYPES: ['application/xml', 'text/xml'],
  ALLOWED_EXTENSIONS: ['.xml'],
};

export const SECURITY_CONFIG = {
  JWT_EXPIRATION: '24h',
  API_KEY_HEADER: 'X-API-Key',
  RATE_LIMIT_WINDOW: 15 * 60 * 1000, // 15 minutes
  RATE_LIMIT_MAX_REQUESTS: 100,
  BCRYPT_SALT_ROUNDS: 12,
} as const;

export const PAGINATION_DEFAULTS = {
  PAGE: 1,
  LIMIT: 20,
  MAX_LIMIT: 100,
  SORT_ORDER: 'desc',
  SORT_BY: 'createdAt',
} as const;

export type Environment = typeof ENVIRONMENTS[keyof typeof ENVIRONMENTS];
export type SortOrder = 'asc' | 'desc'; 
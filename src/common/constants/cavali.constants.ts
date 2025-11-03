export const CAVALI_CONFIG = {
  ENVIRONMENTS: {
    QAE: 'https://qae.cavali.com.pe',
    PRODUCTION: 'https://api.cavali.com.pe',
  },
  TIMEOUT: 30000, // 30 seconds
  RETRY_ATTEMPTS: 3,
  RETRY_DELAY: 1000, // 1 second
} as const;

export const CAVALI_ENDPOINTS = {
  AUTH: {
    TOKEN: '/oauth/token',
    REFRESH: '/oauth/refresh',
    REVOKE: '/oauth/revoke',
  },
  FACTRACK: {
    ADD_INVOICE_INFORMATION: '/factrack/addInvoiceInformation',
    ADD_INVOICE_XML: '/factrack/addInvoiceXML',
    QUERY_INVOICE: '/factrack/queryInvoice',
    GET_INVOICE_STATUS: '/factrack/getInvoiceStatus',
  },
  HEALTH: {
    CHECK: '/health',
    STATUS: '/status',
  },
} as const;

export const CAVALI_HEADERS = {
  DEFAULT: {
    'Content-Type': 'application/json',
    'Accept': 'application/json',
    'User-Agent': 'Cavali-Integration-Mediator/1.0.0',
  },
  AUTH_TOKEN: {
    'Content-Type': 'application/x-www-form-urlencoded',
    'Accept': 'application/json',
  },
  MULTIPART: {
    'Content-Type': 'multipart/form-data',
    'Accept': 'application/json',
  },
} as const;

export const CAVALI_OAUTH = {
  GRANT_TYPE: 'client_credentials',
  SCOPE: 'read write',
  TOKEN_TYPE: 'Bearer',
} as const;

export const CAVALI_INVOICE = {
  DEFAULT_TYPE: 1, // Factura comercial
  DEFAULT_SERIES: 'F001',
  DEFAULT_NUMERATION: 1,
  SERIES_PADDING: 4,
  MAX_SERIES_LENGTH: 4,
  MAX_NUMERATION: 99999999,
  SUPPORTED_CURRENCIES: ['PEN', 'USD', 'EUR'],
  DEFAULT_CURRENCY: 'PEN',
} as const;

export const CAVALI_RESPONSE_CODES = {
  SUCCESS: '0',
  INVALID_CREDENTIALS: '1001',
  INVALID_TOKEN: '1002',
  EXPIRED_TOKEN: '1003',
  INVALID_REQUEST: '2001',
  PROCESSING_ERROR: '2002',
  VALIDATION_ERROR: '2003',
  SYSTEM_ERROR: '5001',
  MAINTENANCE: '5002',
} as const;

export const CAVALI_ENV_VARS = {
  TOKEN_URL: 'CAVALI_TOKEN_URL',
  BASE_URL: 'CAVALI_BASE_URL',
  API_KEY: 'CAVALI_API_KEY',
  CLIENT_ID: 'CAVALI_CLIENT_ID',
  CLIENT_SECRET: 'CAVALI_CLIENT_SECRET',
  GRANT_TYPE: 'CAVALI_GRANT_TYPE',
  TIMEOUT: 'CAVALI_TIMEOUT',
  RETRY_ATTEMPTS: 'CAVALI_RETRY_ATTEMPTS',
} as const;

export const CAVALI_VALIDATION_RULES = {
  RUC: {
    LENGTH: 11,
    PATTERN: /^\d{11}$/,
  },
  INVOICE_NUMBER: {
    MIN_LENGTH: 1,
    MAX_LENGTH: 20,
    PATTERN: /^[A-Z0-9\-]+$/,
  },
  AMOUNT: {
    MIN: 0.01,
    MAX: 999999999.99,
    DECIMAL_PLACES: 2,
  },
  CURRENCY: {
    LENGTH: 3,
    PATTERN: /^[A-Z]{3}$/,
  },
} as const;

export type CavaliEnvironment = typeof CAVALI_CONFIG.ENVIRONMENTS[keyof typeof CAVALI_CONFIG.ENVIRONMENTS];
export type CavaliResponseCode = typeof CAVALI_RESPONSE_CODES[keyof typeof CAVALI_RESPONSE_CODES]; 
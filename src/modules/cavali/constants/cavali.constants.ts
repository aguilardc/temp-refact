/**
 * Constantes para la integración con Cavali API
 */
import { CONTENT_TYPES, HTTP_HEADERS } from '../../../common/constants/http.constants';

// Endpoints de Cavali
export const CAVALI_ENDPOINTS = {
  AUTH: {
    TOKEN: '/auth/token',
  },
  FACTRACK: {
    ADD_INVOICE_INFORMATION: '/factrack/v2/add-invoice-information',
    ADD_INVOICE_XML: '/factrack/v2/add-invoice-xml',
    ADD_INVOICE_CONFORMITY: '/factrack/v2/add-invoice-conformity',
    TRANSFER_ACCOUNTANT: '/factrack/v2/transfer-accountant',
    GET_SUNAT_INVOICE: '/factrack/v2/get-sunat-invoice',
    START_ACV: '/factrack/v2/start-acv',
    GET_PROCESS: '/factrack/v2/get-process',
    REDEEM: '/factrack/v2/invoice/redeem',
  },
} as const;

// Headers por defecto
export const CAVALI_HEADERS = {
  DEFAULT: {
    [HTTP_HEADERS.CONTENT_TYPE]: CONTENT_TYPES.JSON,
  },
  AUTH_TOKEN: {
    [HTTP_HEADERS.CONTENT_TYPE]: CONTENT_TYPES.FORM_URLENCODED,
  },
  MASKED_REQUEST: {
    [HTTP_HEADERS.X_API_KEY]: 'masked',
    [HTTP_HEADERS.AUTHORIZATION]: 'Bearer ***',
    [HTTP_HEADERS.CONTENT_TYPE]: CONTENT_TYPES.JSON,
  },
  RESPONSE: {
    'content-type': CONTENT_TYPES.JSON,
  },
} as const;

// Configuración OAuth2
export const CAVALI_OAUTH = {
  GRANT_TYPE: 'client_credentials',
} as const;

// Configuración de facturas
export const CAVALI_INVOICE = {
  DEFAULT_TYPE: '01', // Factura comercial
  DEFAULT_SERIES: 'E001',
  DEFAULT_NUMERATION: 1,
  SERIES_PADDING: 4, // Ceros a la izquierda para series
} as const;

// Variables de entorno utilizadas
export const CAVALI_ENV_VARS = {
  TOKEN_URL: 'CAVALI_TOKEN_URL',
  BASE_URL: 'CAVALI_BASE_URL',
  API_KEY: 'CAVALI_API_KEY',
  CLIENT_ID: 'CAVALI_CLIENT_ID',
  CLIENT_SECRET: 'CAVALI_CLIENT_SECRET',
  GRANT_TYPE: 'CAVALI_GRANT_TYPE',
} as const;

// Constantes de usuarios
export const CAVALI_USERS = {
  DEFAULT_USER: 'user.mgi',
} as const;

// URLs por defecto (fallback)
export const CAVALI_DEFAULT_URLS = {
  QAE: 'https://api.qae.cavali.com.pe',
} as const;

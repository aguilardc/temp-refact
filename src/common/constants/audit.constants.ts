export const AUDIT_LEVELS = {
  INFO: 'info',
  WARN: 'warn',
  ERROR: 'error',
  DEBUG: 'debug',
} as const;

export const AUDIT_ACTIONS = {
  CREATE: 'create',
  READ: 'read',
  UPDATE: 'update',
  DELETE: 'delete',
  LOGIN: 'login',
  LOGOUT: 'logout',
  UPLOAD: 'upload',
  DOWNLOAD: 'download',
  PROCESS: 'process',
  VALIDATE: 'validate',
  SEND: 'send',
  RECEIVE: 'receive',
  SYNC: 'sync',
  EXPORT: 'export',
  IMPORT: 'import',
} as const;

export const AUDIT_CATEGORIES = {
  AUTHENTICATION: 'authentication',
  AUTHORIZATION: 'authorization',
  DATA_ACCESS: 'data_access',
  DATA_MODIFICATION: 'data_modification',
  FILE_OPERATION: 'file_operation',
  INTEGRATION: 'integration',
  SYSTEM: 'system',
  SECURITY: 'security',
  BUSINESS: 'business',
} as const;

export const AUDIT_SOURCES = {
  API: 'api',
  WEB: 'web',
  MOBILE: 'mobile',
  SYSTEM: 'system',
  SCHEDULER: 'scheduler',
  WEBHOOK: 'webhook',
  INTEGRATION: 'integration',
} as const;

export const AUDIT_RETENTION_POLICIES = {
  CRITICAL: 7 * 365, // 7 years for critical data
  BUSINESS: 3 * 365, // 3 years for business data
  OPERATIONAL: 1 * 365, // 1 year for operational data
  DEBUG: 30, // 30 days for debug data
  DEFAULT: 90, // 90 days default
} as const;

export const AUDIT_SENSITIVE_FIELDS = [
  'password',
  'secret',
  'token',
  'key',
  'apiKey',
  'api_key',
  'clientSecret',
  'client_secret',
  'accessToken',
  'access_token',
  'refreshToken',
  'refresh_token',
  'authorization',
  'x-api-key',
  'x-auth-token',
  'cookie',
  'session',
] as const;

export const AUDIT_MESSAGES = {
  CREATED: 'Registro creado exitosamente',
  UPDATED: 'Registro actualizado exitosamente',
  DELETED: 'Registro eliminado exitosamente',
  ACCESSED: 'Registro accedido exitosamente',
  UPLOADED: 'Archivo subido exitosamente',
  DOWNLOADED: 'Archivo descargado exitosamente',
  PROCESSED: 'Procesamiento completado exitosamente',
  VALIDATED: 'Validación completada exitosamente',
  SENT: 'Datos enviados exitosamente',
  RECEIVED: 'Datos recibidos exitosamente',
  SYNCHRONIZED: 'Sincronización completada exitosamente',
  EXPORTED: 'Exportación completada exitosamente',
  IMPORTED: 'Importación completada exitosamente',
  LOGIN_SUCCESS: 'Inicio de sesión exitoso',
  LOGIN_FAILED: 'Inicio de sesión fallido',
  LOGOUT_SUCCESS: 'Cierre de sesión exitoso',
  UNAUTHORIZED_ACCESS: 'Intento de acceso no autorizado',
  VALIDATION_FAILED: 'Validación fallida',
  PROCESSING_FAILED: 'Procesamiento fallido',
  INTEGRATION_SUCCESS: 'Integración completada exitosamente',
  INTEGRATION_FAILED: 'Integración fallida',
  SYSTEM_ERROR: 'Error del sistema',
  BUSINESS_ERROR: 'Error de negocio',
} as const;

export const AUDIT_METADATA_KEYS = {
  USER_AGENT: 'userAgent',
  IP_ADDRESS: 'ipAddress',
  REQUEST_ID: 'requestId',
  SESSION_ID: 'sessionId',
  CORRELATION_ID: 'correlationId',
  TRACE_ID: 'traceId',
  SPAN_ID: 'spanId',
  DURATION: 'duration',
  FILE_SIZE: 'fileSize',
  FILE_COUNT: 'fileCount',
  RECORD_COUNT: 'recordCount',
  BATCH_ID: 'batchId',
  PROCESS_ID: 'processId',
  INTEGRATION_TYPE: 'integrationType',
  EXTERNAL_SYSTEM: 'externalSystem',
  API_VERSION: 'apiVersion',
  CLIENT_VERSION: 'clientVersion',
} as const;

export const AUDIT_QUERY_DEFAULTS = {
  PAGE_SIZE: 20,
  MAX_PAGE_SIZE: 100,
  SORT_BY: 'createdAt',
  SORT_ORDER: 'desc',
  DATE_RANGE_DAYS: 30,
} as const;

export type AuditLevel = typeof AUDIT_LEVELS[keyof typeof AUDIT_LEVELS];
export type AuditAction = typeof AUDIT_ACTIONS[keyof typeof AUDIT_ACTIONS];
export type AuditCategory = typeof AUDIT_CATEGORIES[keyof typeof AUDIT_CATEGORIES];
export type AuditSource = typeof AUDIT_SOURCES[keyof typeof AUDIT_SOURCES];
export type AuditMessage = typeof AUDIT_MESSAGES[keyof typeof AUDIT_MESSAGES]; 
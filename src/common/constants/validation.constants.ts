export const VALIDATION_MESSAGES = {
  REQUIRED: 'Este campo es requerido',
  INVALID_FORMAT: 'El formato del campo es inválido',
  INVALID_LENGTH: 'La longitud del campo es inválida',
  INVALID_RANGE: 'El valor está fuera del rango permitido',
  INVALID_TYPE: 'El tipo de dato es inválido',
  INVALID_EMAIL: 'El formato del email es inválido',
  INVALID_URL: 'El formato de la URL es inválido',
  INVALID_DATE: 'El formato de la fecha es inválido',
  INVALID_PHONE: 'El formato del teléfono es inválido',
  INVALID_FILE: 'El archivo no es válido',
  FILE_TOO_LARGE: 'El archivo es demasiado grande',
  TOO_MANY_FILES: 'Demasiados archivos',
  UNSUPPORTED_FILE_TYPE: 'Tipo de archivo no soportado',
} as const;

export const FIELD_VALIDATION_RULES = {
  RUC: {
    LENGTH: 11,
    PATTERN: /^\d{11}$/,
    MESSAGE: 'El RUC debe tener 11 dígitos numéricos',
  },
  DNI: {
    LENGTH: 8,
    PATTERN: /^\d{8}$/,
    MESSAGE: 'El DNI debe tener 8 dígitos numéricos',
  },
  PHONE: {
    MIN_LENGTH: 7,
    MAX_LENGTH: 15,
    PATTERN: /^[\+]?[\d\s\-\(\)]+$/,
    MESSAGE: 'El teléfono debe tener entre 7 y 15 dígitos',
  },
  EMAIL: {
    MAX_LENGTH: 255,
    PATTERN: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
    MESSAGE: 'El email debe tener un formato válido',
  },
  CURRENCY: {
    LENGTH: 3,
    PATTERN: /^[A-Z]{3}$/,
    MESSAGE: 'La moneda debe ser un código ISO de 3 letras',
  },
  AMOUNT: {
    MIN: 0.01,
    MAX: 999999999.99,
    DECIMAL_PLACES: 2,
    MESSAGE: 'El monto debe ser mayor a 0.01 y menor a 999,999,999.99',
  },
  PERCENTAGE: {
    MIN: 0,
    MAX: 100,
    DECIMAL_PLACES: 2,
    MESSAGE: 'El porcentaje debe estar entre 0 y 100',
  },
  DATE: {
    FORMAT: 'YYYY-MM-DD',
    PATTERN: /^\d{4}-\d{2}-\d{2}$/,
    MESSAGE: 'La fecha debe tener el formato YYYY-MM-DD',
  },
  DATETIME: {
    FORMAT: 'YYYY-MM-DDTHH:mm:ss.SSSZ',
    PATTERN: /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/,
    MESSAGE: 'La fecha y hora debe tener el formato ISO 8601',
  },
} as const;

export const FILE_VALIDATION_RULES = {
  XML: {
    MIME_TYPES: ['application/xml', 'text/xml'],
    EXTENSIONS: ['.xml'],
    MAX_SIZE: 5 * 1024 * 1024, // 5MB
    MESSAGE: 'El archivo debe ser XML y no exceder 5MB',
  },
  PDF: {
    MIME_TYPES: ['application/pdf'],
    EXTENSIONS: ['.pdf'],
    MAX_SIZE: 10 * 1024 * 1024, // 10MB
    MESSAGE: 'El archivo debe ser PDF y no exceder 10MB',
  },
  IMAGE: {
    MIME_TYPES: ['image/jpeg', 'image/png', 'image/gif', 'image/webp'],
    EXTENSIONS: ['.jpg', '.jpeg', '.png', '.gif', '.webp'],
    MAX_SIZE: 2 * 1024 * 1024, // 2MB
    MESSAGE: 'El archivo debe ser una imagen y no exceder 2MB',
  },
  EXCEL: {
    MIME_TYPES: [
      'application/vnd.ms-excel',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    ],
    EXTENSIONS: ['.xls', '.xlsx'],
    MAX_SIZE: 10 * 1024 * 1024, // 10MB
    MESSAGE: 'El archivo debe ser Excel y no exceder 10MB',
  },
} as const;

export const VALIDATION_PATTERNS = {
  ALPHANUMERIC: /^[a-zA-Z0-9]+$/,
  ALPHANUMERIC_SPACES: /^[a-zA-Z0-9\s]+$/,
  NUMERIC: /^\d+$/,
  DECIMAL: /^\d+(\.\d{1,2})?$/,
  ALPHA: /^[a-zA-Z]+$/,
  ALPHA_SPACES: /^[a-zA-Z\s]+$/,
  UUID: /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
  HEX_COLOR: /^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/,
  BASE64: /^[A-Za-z0-9+/]*={0,2}$/,
  URL: /^https?:\/\/(www\.)?[-a-zA-Z0-9@:%._\+~#=]{1,256}\.[a-zA-Z0-9()]{1,6}\b([-a-zA-Z0-9()@:%_\+.~#?&//=]*)$/,
  IP_ADDRESS: /^(?:(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.){3}(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)$/,
} as const;

export const VALIDATION_LIMITS = {
  STRING: {
    MIN_LENGTH: 1,
    MAX_LENGTH: 255,
    LONG_TEXT_MAX_LENGTH: 5000,
  },
  NUMBER: {
    MIN: -999999999,
    MAX: 999999999,
    DECIMAL_PLACES: 2,
  },
  ARRAY: {
    MIN_ITEMS: 1,
    MAX_ITEMS: 100,
  },
  FILE: {
    MIN_SIZE: 1, // 1 byte
    MAX_SIZE: 50 * 1024 * 1024, // 50MB
    MAX_FILES: 10,
  },
} as const;

export const VALIDATION_RESPONSE_CONSTANTS = {
  DEFAULT_PROCESS_ID: 4376167,
  MESSAGES: {
    VALIDATION_SUCCESS: 'procesado exitosamente',
    UUID_VALIDATION_ERROR: 'no tiene un formato UUID válido',
    INTERNAL_SUCCESS: true,
    EXTERNAL_SERVICE_ERROR: 'El servicio externo no devolvió una respuesta esperada'
  }
} as const;

export const VALIDATION_AUDIT_CONSTANTS = {
  VALIDATION_LOG_MESSAGE: 'con errores de validación. Errores:',
  SUCCESS_LOG_MESSAGE: 'procesado. Exitosos:',
  ERROR_LOG_MESSAGE: 'Error interno en'
} as const;

export type ValidationMessage = typeof VALIDATION_MESSAGES[keyof typeof VALIDATION_MESSAGES];
export type ValidationPattern = typeof VALIDATION_PATTERNS[keyof typeof VALIDATION_PATTERNS]; 
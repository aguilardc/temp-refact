/**
 * Constantes comunes para headers HTTP y content types
 */

// Content Types comunes
export const CONTENT_TYPES = {
  JSON: 'application/json',
  FORM_URLENCODED: 'application/x-www-form-urlencoded',
  XML: 'application/xml',
  TEXT: 'text/plain',
  HTML: 'text/html',
} as const;

// Headers HTTP comunes
export const HTTP_HEADERS = {
  CONTENT_TYPE: 'Content-Type',
  AUTHORIZATION: 'Authorization',
  USER_AGENT: 'User-Agent',
  ACCEPT: 'Accept',
  X_API_KEY: 'x-api-key',
} as const;

// Headers comunes pre-construidos
export const COMMON_HEADERS = {
  JSON: {
    [HTTP_HEADERS.CONTENT_TYPE]: CONTENT_TYPES.JSON,
  },
  FORM_URLENCODED: {
    [HTTP_HEADERS.CONTENT_TYPE]: CONTENT_TYPES.FORM_URLENCODED,
  },
  XML: {
    [HTTP_HEADERS.CONTENT_TYPE]: CONTENT_TYPES.XML,
  },
} as const;

// Headers de respuesta comunes
export const RESPONSE_HEADERS = {
  JSON: {
    'content-type': CONTENT_TYPES.JSON,
  },
  XML: {
    'content-type': CONTENT_TYPES.XML,
  },
  TEXT: {
    'content-type': CONTENT_TYPES.TEXT,
  },
} as const;

// Headers sensibles que deben ser enmascarados en logs
export const SENSITIVE_HEADERS = [
  'authorization',
  'x-api-key', 
  'cookie',
  'x-auth-token',
  'x-access-token',
  'api-key',
] as const;

// Campos sensibles que deben ser enmascarados en logs
export const SENSITIVE_FIELDS = [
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
] as const;

// Función de utilidad para ofuscar datos sensibles
export const maskSensitiveData = (data: any): any => {
  if (!data) return data;
  
  if (typeof data === 'string') {
    return data.length > 8 ? `${data.substring(0, 4)}***${data.substring(data.length - 4)}` : '***';
  }
  
  if (typeof data === 'object') {
    const masked = { ...data };
    
    Object.keys(masked).forEach(key => {
      const lowerKey = key.toLowerCase();
      const isSensitive = SENSITIVE_FIELDS.some(field => lowerKey.includes(field.toLowerCase()));
      
      if (isSensitive) {
        masked[key] = typeof masked[key] === 'string' 
          ? (masked[key].length > 8 ? `${masked[key].substring(0, 4)}***${masked[key].substring(masked[key].length - 4)}` : '***')
          : '***';
      }
    });
    
    return masked;
  }
  
  return data;
};

// Función específica para ofuscar API keys y tokens
export const maskApiKey = (apiKey: string): string => {
  if (!apiKey) return 'not_configured';
  return apiKey.length > 8 ? `${apiKey.substring(0, 4)}***${apiKey.substring(apiKey.length - 4)}` : '***';
};

export const WEBHOOK_TYPES = {
  CAVALI_UPDATE: 'CAVALI_UPDATE',
  GITHUB: 'github',
  SLACK: 'slack',
  STRIPE: 'stripe',
  SHOPIFY: 'shopify',
  PAYPAL: 'paypal',
  PAYMENT: 'payment',
  NOTIFICATION: 'notification',
  EVENT_DRIVEN: 'event-driven',
  GENERIC: 'generic',
} as const;

export const APPLICATION_TYPES = {
  FACTOR_STATUS_INVOICE: 'FACTOR_STATUS_INVOICE',
} as const;

export const WEBHOOK_PROCESSING = {
  BACKGROUND_DELAY_MS: 0,
  MAX_PAYLOAD_SIZE_BYTES: 1024 * 1024,
} as const;

export const WEBHOOK_HEADERS = {
  CONTENT_TYPE: 'content-type',
  X_API_KEY: 'x-api-key',
  X_GITHUB_EVENT: 'x-github-event',
  X_SLACK_SIGNATURE: 'x-slack-signature',
  STRIPE_SIGNATURE: 'stripe-signature',
  X_SHOPIFY_TOPIC: 'x-shopify-topic',
  X_PAYPAL_TRANSMISSION_ID: 'x-paypal-transmission-id',
  AUTHORIZATION: 'authorization',
  X_AUTH_TOKEN: 'x-auth-token',
  COOKIE: 'cookie',
} as const;

export const WEBHOOK_SOURCES = {
  GITHUB: 'GitHub',
  SLACK: 'Slack',
  STRIPE: 'Stripe',
  SHOPIFY: 'Shopify',
  PAYPAL: 'PayPal',
  LOAD_BALANCER: 'Load Balancer/Proxy',
  UNKNOWN: 'Unknown',
} as const;

export const WEBHOOK_MESSAGES = {
  RECEIVED_SUCCESS: 'Webhook recibido exitosamente',
  PROCESSING_SUCCESS: 'Webhook procesado exitosamente',
  RETRY_CONFIGURED: 'Webhook procesado y configurado para reintentos',
  VALIDATION_ERROR: 'Los datos del webhook son requeridos',
  PROCESSING_ERROR: 'Error al procesar datos de webhook con reintentos',
  REGISTRATION_ERROR: 'Error al registrar solicitud de webhook',
} as const; 
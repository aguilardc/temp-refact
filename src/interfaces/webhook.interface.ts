import { WebhookReceivePayload } from "@/modules/webhook/interfaces";

export interface WebhookResponse {
  success: boolean;
  data?: any;
  status: number;
  message: string;
  metadata?: any;
  retryInfo?: {
    maxRetries: number;
    targetEndpoint: string;
    targetEndpointResponse?: any;
    targetEndpointError?: any;
    isSuccessfulResponse?: boolean;
    retryCount?: number;
  };
}

export interface WebhookRequestData {
  endpoint: string;
  method: string;
  url: string;
  headers: Record<string, any>;
  body: Record<string, any>;
  query: Record<string, any>;
  sourceIp: string;
  userAgent: string;
  timestamp?: Date;
}

export interface WebhookLogUpdate {
  status?: 'received' | 'processing' | 'processed' | 'error' | 'rejected';
  response?: Record<string, any>;
  processedAt?: Date;
  errorMessage?: string;
  processingDuration?: number;
  webhookType?: string;
  sourceApplication?: string;
  validationResult?: WebhookValidationResult;
}

export interface WebhookPayloadMetadata {
  contentType?: string;
  contentLength?: number;
  bodyKeys?: string[];
  headerKeys?: string[];
  queryKeys?: string[];
  hasFiles?: boolean;
  estimatedDataType?: string;
  signature?: string;
  webhookSource?: string;
}

export interface WebhookValidationResult {
  isValid: boolean;
  errors?: string[];
  warnings?: string[];
}

export interface WebhookProcessingMetadata {
  payloadAnalysis: {
    bodyStructure: string;
    keyCount: number;
    dataTypes: Record<string, string>;
    nestingLevel: number;
  };
  securityAnalysis: {
    hasSignature: boolean;
    ipWhitelisted?: boolean;
    userAgentTrusted?: boolean;
  };
  processingStats: {
    startTime: Date;
    endTime: Date;
    duration: number;
  };
}

export interface WebhookIncomingData {
  body: WebhookReceivePayload;
  headers: Record<string, any>;
  metadata: {
    ip?: string;
    userAgent?: string;
    endpoint?: string;
    method?: string;
  };
}

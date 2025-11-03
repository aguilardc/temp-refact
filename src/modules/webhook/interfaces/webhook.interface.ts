export interface WebhookConfigSummary {
  webhookType: string;
  targetEndpoint: string;
  targetMethod: string;
  maxRetries: number;
  application: string; // Added property
}

export interface WebhookReceiveResponse {
  success: boolean;
  status: number;
  message: string;
  data: {
    auditLogId?: string;
    receivedAt: string;
    retrySystemEnabled?: boolean;
    webhookConfig?: WebhookConfigSummary | null;
  };
}

export interface WebhookProcessingRequest {
  body: any;
  headers: Record<string, any>;
  metadata: {
    ip?: string;
    userAgent?: string;
    endpoint?: string;
    method?: string;
  };
}

export interface WebhookBackgroundProcessing {
  webhookData: WebhookProcessingRequest;
  targetEndpoint?: string;
  targetMethod?: string;
  configHeaders?: Record<string, any>;
  logId: string;
  maxRetries?: number;
}
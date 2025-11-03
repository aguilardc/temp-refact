export interface TransferAccountantResponse {
  success: boolean;
  data?: {
    transferAccountantId: string;
    status: string;
    message: string;
    processedAt: string;
    items: {
      providerRuc: number;
      series: string;
      numeration: number;
      status: string;
    }[];
  };
  error?: {
    code: string;
    message: string;
    details?: any;
  };
}

export interface CavaliTransferAccountantResponse {
  success: boolean;
  message: string;
  status?: number;
  rawResponse?: any;
  data?: {
    transferAccountantId: string;
    status: string;
    processedItems: number;
    totalItems: number;
    timestamp: string;
  };
  errors?: {
    code: string;
    message: string;
    field?: string;
  }[];
} 
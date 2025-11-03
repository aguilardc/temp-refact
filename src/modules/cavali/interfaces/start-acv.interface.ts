export interface StartACVResponse {
  idProceso?: number;
  resultCode?: number;
  message?: string;
}

export interface StartACVApiResponse {
  status: number;
  response: StartACVResponse;
}

export interface CavaliStartACVResponse {
  success: boolean;
  data?: StartACVApiResponse;
  status: number;
  message: string;
  rawResponse?: any;
}

export interface StartACVInvoice {
  providerRuc: number;
  series: string;
  numeration: number;
  authorizationNumber?: string;
  invoiceType: string;
  additionalFieldOne?: string;
  additionalFieldTwo?: string;
}

export interface StartACVInvoiceDetail {
  invoice: StartACVInvoice[];
}

export interface StartACVRequest {
  invoiceDetail: StartACVInvoiceDetail;
} 
export interface GetProcessInvoice {
  ruc?: number;
  serie?: string;
  numeration?: number;
  authorizationNumber?: string;
  resultCode: string;
  message: string;
}

export interface GetProcessInvoiceDetail {
  Invoice?: GetProcessInvoice[];
}

export interface GetProcessData {
  idProcess?: number;
  idService: string;
  state: string;
  date: string;
  ProcessInvoiceDetail?: GetProcessInvoiceDetail;
}

export interface GetProcessResponse {
  Process?: GetProcessData;
}

export interface GetProcessApiResponse {
  status: number;
  response: GetProcessResponse;
}

export interface CavaliGetProcessResponse {
  success: boolean;
  data?: GetProcessApiResponse;
  status: number;
  message: string;
  rawResponse?: any;
}

export interface GetProcessRequest {
  ProcessFilter: {
    idProcess: number;
  };
} 
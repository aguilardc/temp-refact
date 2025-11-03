export interface AddInvoiceInformationResponse {
  processId?: number;
  resultCode?: string;
  message?: string;
}

export interface AddInvoiceInformationApiResponse {
  addInvoiceInformationResponse: AddInvoiceInformationResponse;
}

export interface CavaliAddInvoiceInformationResponse {
  success: boolean;
  data?: AddInvoiceInformationApiResponse;
  status: number;
  message: string;
  rawResponse?: any;
}

// Interfaces para los datos de entrada que coinciden con el JSON de ejemplo
export interface InvoiceCode {
  providerRuc: number;
  series: string;
  numeration: number;
  authorizationNumber?: string;
  invoiceType: string;
}

export interface Payment {
  number: number;
  netAmount: number;
  paymentDate: string;
}

export interface PaymentDetail {
  payment: Payment[];
}

export interface InvoiceInformationAdditional {
  invoiceCode: InvoiceCode;
  expirationDate?: string;
  department?: string;
  province?: string;
  district?: string;
  addressSupplier?: string;
  acqDepartment?: string;
  acqProvince?: string;
  acqDistrict?: string;
  addressAcquirer?: string;
  typePayment?: number;
  numberQuota?: number;
  deliverDateAcq?: string;
  aceptedDate?: string;
  paymentDate?: string;
  netAmount?: number;
  otherOne?: string;
  otherTwo?: string;
  paymentDetail?: PaymentDetail;
  additionalFieldOne?: any;
  additionalFieldTwo?: any;
}

export interface InvoiceInformationAdditionalDetail {
  invoiceInformationAdditional: InvoiceInformationAdditional[];
}

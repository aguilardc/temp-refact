export interface AddInvoiceXMLResponse {
  status: number;
  response: {
    idProceso: number;
    resultCode: number;
    message: string;
  };
}

export interface CavaliAddInvoiceXMLResponse {
  success: boolean;
  data: AddInvoiceXMLResponse;
  status: number;
  message: string;
  rawResponse?: any;
} 
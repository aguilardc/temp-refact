import { HTTP_HEADERS } from '../../../common/constants/http.constants';

export interface CavaliInvoiceXMLItem {
  name: string;
  fileXml: string;
  auditLogId?: string;
  auditDate?: string;
}

export interface CavaliProcessDetail {
  processNumber?: number;
}

export interface CavaliInvoiceXMLDetail {
  invoiceXML: CavaliInvoiceXMLItem[];
}

export interface CavaliInvoiceXMLRequest {
  processDetail?: CavaliProcessDetail;
  invoiceXMLDetail: CavaliInvoiceXMLDetail;
}

export interface CavaliInvoiceXMLResponse {
  success: boolean;
  data: any;
  status: number;
  message: string;
}

export interface CavaliInvoiceXMLGenericResponse {
  success: boolean;
  data: any;
  status: number;
  message: string;
}

export interface CavaliHeaders extends Record<string, string> {
  [HTTP_HEADERS.X_API_KEY]: string;
  [HTTP_HEADERS.AUTHORIZATION]: string;
  [HTTP_HEADERS.CONTENT_TYPE]: string;
}

export interface CavaliBasicHeaders extends Record<string, string> {
  [HTTP_HEADERS.X_API_KEY]: string;
  [HTTP_HEADERS.CONTENT_TYPE]: string;
}

export interface CavaliMaskedHeaders extends Record<string, string> {
  [HTTP_HEADERS.X_API_KEY]: string;
  [HTTP_HEADERS.AUTHORIZATION]: string;
  [HTTP_HEADERS.CONTENT_TYPE]: string;
} 
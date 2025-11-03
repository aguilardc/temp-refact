export interface AddInvoiceConformityError {
  cid: string;
  message: string;
}

export interface AddInvoiceConformityResponse {
  success: boolean;
  message: string;
  status: number;
  data: {
    auditLogId: string;
    invoiceCount: number;
    failedInvoices: number;
    internalSuccess: boolean;
    idProceso: number | null;
    errors: AddInvoiceConformityError[];
  };
}

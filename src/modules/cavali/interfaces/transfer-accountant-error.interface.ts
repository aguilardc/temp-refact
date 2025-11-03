export interface TransferAccountantError {
  cid: string;
  message: string;
}

export interface TransferAccountantProcessResult {
  success: boolean;
  message: string;
  status: number;
  data: {
    auditLogId: string;
    invoiceCount: number;
    failedInvoices: number;
    internalSuccess: boolean;
    idProceso?: number;
    errors: TransferAccountantError[];
  };
}

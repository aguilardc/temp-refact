export interface RedeemError {
  cid: string;
  message: string;
}

export interface RedeemResponse {
  success: boolean;
  message: string;
  status: number;
  data: {
    auditLogId: string;
    invoiceCount: number;
    failedInvoices: number;
    internalSuccess: boolean;
    idProceso: number;
    errors: RedeemError[];
  };
}

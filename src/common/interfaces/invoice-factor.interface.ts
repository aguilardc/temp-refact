export interface InvoiceFactor {
  base64: string;
  data: {
    cid: string;
    ruc: string;
    serie: string;
    number: string;
    ubigeo: string;
    paydate: string;
    netAmount: number;
  };
}

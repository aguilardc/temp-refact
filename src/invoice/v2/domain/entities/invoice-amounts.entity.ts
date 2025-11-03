/**
 * Montos de la factura
 */
export class InvoiceAmounts {
  subtotal: number;
  tax: number;
  total: number;
  discount?: number;

  constructor(partial: Partial<InvoiceAmounts>) {
    Object.assign(this, partial);
  }
}

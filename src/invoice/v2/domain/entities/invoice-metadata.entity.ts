/**
 * Metadata adicional
 */
export class InvoiceMetadata {
  source?: string;
  processingTime?: number;
  cavaliSent?: boolean;
  [key: string]: any;

  constructor(partial: Partial<InvoiceMetadata>) {
    Object.assign(this, partial);
  }
}

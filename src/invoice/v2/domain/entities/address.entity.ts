/**
 * Dirección
 */
export class Address {
  ubigeo?: string;
  department?: string;
  province?: string;
  district?: string;
  street?: string;

  constructor(partial: Partial<Address>) {
    Object.assign(this, partial);
  }
}

import {Address} from "@/invoice/v2/domain/entities/address.entity";

/**
 * Parte involucrada (Proveedor o Cliente)
 */
export class Party {
  ruc: string;
  name: string;
  tradeName?: string;
  address?: Address;

  constructor(partial: Partial<Party>) {
    Object.assign(this, partial);
  }
}

import {Party} from "@/invoice/v2/domain/entities/party.entity";
import {InvoiceAmounts} from "@/invoice/v2/domain/entities/invoice-amounts.entity";
import {Detraction} from "@/invoice/v2/domain/entities/detraction.entity";
import {InvoiceMetadata} from "@/invoice/v2/domain/entities/invoice-metadata.entity";
import {InvoiceDocumentType} from "@/invoice/v2/domain/enums/invoice-document-type.enum";
import {Currency} from "@/invoice/v2/domain/enums/currency.enum";
import {InvoiceStatus} from "@/invoice/v2/domain/enums/invoice-status.enum";

/**
 * Entidad de dominio: Factura
 */
export class Invoice {
  id?: string;

  // Identificación
  number: string;
  serie: string;
  correlativo: string;
  documentType: InvoiceDocumentType;

  // Partes
  supplier: Party;
  customer: Party;

  // Fechas
  issuedAt: Date;
  dueDate?: Date;

  // Montos
  amounts: InvoiceAmounts;
  currency: Currency;

  // Estado
  status: InvoiceStatus;

  // Detracción
  detraction?: Detraction;

  // Metadata
  metadata?: InvoiceMetadata;

  // Timestamps
  createdAt?: Date;
  updatedAt?: Date;

  constructor(partial: Partial<Invoice>) {
    Object.assign(this, partial);
  }
}




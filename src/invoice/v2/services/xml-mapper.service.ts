import {Invoice} from '../domain/entities/invoice.entity';
import {ParsedInvoiceData} from './types/xml-parser.types';
import {InvoiceMetadata} from "@/invoice/v2/domain/entities/invoice-metadata.entity";
import {Party} from "@/invoice/v2/domain/entities/party.entity";
import {InvoiceAmounts} from "@/invoice/v2/domain/entities/invoice-amounts.entity";
import {InvoiceStatus} from "@/invoice/v2/domain/enums/invoice-status.enum";
import {InvoiceDocumentType} from "@/invoice/v2/domain/enums/invoice-document-type.enum";
import {Currency} from "@/invoice/v2/domain/enums/currency.enum";
import {Detraction} from "@/invoice/v2/domain/entities/detraction.entity";

/**
 * Resultado de mapeo de un item individual
 */
export interface MapperResult {
  success: boolean;
  invoice?: Invoice;
  error?: string;
}

/**
 * Resultado de mapeo batch
 */
export interface BatchMapperResult {
  successes: Invoice[];
  failures: Array<{ data: ParsedInvoiceData; error: string }>;
}

/**
 * Servicio para mapear datos parseados de XML a entidades de dominio
 */
export class XMLMapperService {
  /**
   * Mapea datos parseados a una entidad Invoice
   * @param data - Datos parseados del XML
   * @param metadata - Metadata adicional opcional
   * @throws Error si las validaciones de negocio fallan
   */
  toInvoice(data: ParsedInvoiceData, metadata?: InvoiceMetadata): Invoice {
    // Validar reglas de negocio antes de mapear
    this.validateBusinessRules(data);

    // Mapear proveedor y cliente
    const supplier = new Party({
      ruc: data.supplierRuc,
      name: data.supplierName,
    });

    const customer = new Party({
      ruc: data.clientRuc,
      name: data.clientName,
    });

    // Mapear montos
    const amounts = new InvoiceAmounts({
      subtotal: this.roundToTwoDecimals(data.subtotal),
      tax: this.roundToTwoDecimals(data.tax),
      total: this.roundToTwoDecimals(data.total),
    });

    // Mapear fecha de emisión
    const issuedAt = this.parseDate(data.issuedAt);

    // Mapear fecha de vencimiento si existe
    const dueDate = data.dueDate ? this.parseDate(data.dueDate) : undefined;

    // Mapear detracción si existe
    const detraction = this.mapDetraction(data);

    // Mapear tipo de documento
    const documentType = this.mapDocumentType(data.documentType);

    // Mapear moneda
    const currency = this.mapCurrency(data.currency);

    // Crear entidad Invoice
    const invoice = new Invoice({
      number: data.invoiceNumber,
      serie: data.serie,
      correlativo: data.correlativo,
      documentType,
      supplier,
      customer,
      issuedAt,
      dueDate,
      amounts,
      currency,
      status: InvoiceStatus.PENDING,
      detraction,
      metadata,
    });

    return invoice;
  }

  /**
   * Mapea un array de datos parseados a entidades Invoice
   * @param dataArray - Array de datos parseados
   * @returns Array de entidades Invoice
   */
  toInvoiceArray(dataArray: ParsedInvoiceData[]): Invoice[] {
    return dataArray.map(data => this.toInvoice(data));
  }

  /**
   * Mapea un array de datos parseados de forma segura
   * Continúa procesando aunque algunos items fallen
   * @param dataArray - Array de datos parseados
   * @returns Resultado con éxitos y fallos
   */
  toInvoiceArraySafe(dataArray: ParsedInvoiceData[]): BatchMapperResult {
    const successes: Invoice[] = [];
    const failures: Array<{ data: ParsedInvoiceData; error: string }> = [];

    for (const data of dataArray) {
      try {
        const invoice = this.toInvoice(data);
        successes.push(invoice);
      } catch (error) {
        failures.push({
          data,
          error: error.message,
        });
      }
    }

    return {successes, failures};
  }

  /**
   * Valida reglas de negocio
   */
  private validateBusinessRules(data: ParsedInvoiceData): void {
    // Validar RUC del proveedor
    if (!this.isValidRuc(data.supplierRuc)) {
      throw new Error('RUC del proveedor debe tener 11 dígitos numéricos');
    }

    // Validar RUC del cliente
    if (!this.isValidRuc(data.clientRuc)) {
      throw new Error('RUC del cliente debe tener 11 dígitos numéricos');
    }

    // Validar formato de serie
    if (!this.isValidSerie(data.serie)) {
      throw new Error('Serie debe tener 4 caracteres');
    }

    // Validar que total = subtotal + tax (con tolerancia de redondeo)
    const expectedTotal = data.subtotal + data.tax;
    const difference = Math.abs(data.total - expectedTotal);

    if (difference > 0.05) {
      throw new Error(
        `Total no coincide: esperado ${expectedTotal.toFixed(2)}, recibido ${data.total.toFixed(2)}`
      );
    }
  }

  /**
   * Valida formato de RUC (11 dígitos)
   */
  private isValidRuc(ruc: string): boolean {
    return /^\d{11}$/.test(ruc);
  }

  /**
   * Valida formato de serie (4 caracteres)
   */
  private isValidSerie(serie: string): boolean {
    return serie && serie.length === 4;
  }

  /**
   * Mapea tipo de documento
   */
  private mapDocumentType(documentType: string): InvoiceDocumentType {
    switch (documentType) {
      case '01':
        return InvoiceDocumentType.FACTURA;
      case '03':
        return InvoiceDocumentType.BOLETA;
      case '07':
        return InvoiceDocumentType.NOTA_CREDITO;
      case '08':
        return InvoiceDocumentType.NOTA_DEBITO;
      default:
        return InvoiceDocumentType.FACTURA;
    }
  }

  /**
   * Mapea moneda
   */
  private mapCurrency(currency: string): Currency {
    switch (currency.toUpperCase()) {
      case 'PEN':
        return Currency.PEN;
      case 'USD':
        return Currency.USD;
      case 'EUR':
        return Currency.EUR;
      default:
        return Currency.PEN;
    }
  }

  /**
   * Mapea detracción si existe
   */
  private mapDetraction(data: ParsedInvoiceData): Detraction | undefined {
    if (!data.detraction || data.detraction <= 0) {
      return undefined;
    }

    // Calcular porcentaje de detracción
    const percentage = this.roundToTwoDecimals((data.detraction / data.total) * 100);

    return new Detraction({
      amount: this.roundToTwoDecimals(data.detraction),
      percentage,
      code: data.detractionCode || '',
    });
  }

  /**
   * Parsea una fecha ISO string a Date
   */
  private parseDate(dateString: string): Date {
    const date = new Date(dateString);

    if (isNaN(date.getTime())) {
      throw new Error(`Fecha inválida: ${dateString}`);
    }

    return date;
  }

  /**
   * Redondea un número a 2 decimales
   */
  private roundToTwoDecimals(value: number): number {
    return Math.round(value * 100) / 100;
  }
}
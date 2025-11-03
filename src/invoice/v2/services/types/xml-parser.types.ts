/**
 * Resultado del parseo de XML
 */
export interface ParseResult {
  success: boolean;
  data?: ParsedInvoiceData;
  error?: string;
}

/**
 * Datos extraídos de la factura XML
 */
export interface ParsedInvoiceData {
  // Identificación
  invoiceNumber: string;
  serie: string;
  correlativo: string;
  documentType: string;
  documentTypeName: string;

  // Partes
  supplierRuc: string;
  supplierName: string;
  clientRuc: string;
  clientName: string;

  // Fechas
  issueDate: string;
  issueTime?: string;
  issuedAt: string;

  // Montos
  subtotal: number;
  tax: number;
  total: number;
  currency: string; // ⭐ Asegúrate que está aquí

  // Opcionales
  detraction?: number;
  detractionCode?: string;
  dueDate?: string;
  reference?: string;
}

/**
 * Mapeo de códigos de tipo de documento SUNAT
 */
export const DOCUMENT_TYPE_NAMES: Record<string, string> = {
  '01': 'FACTURA',
  '03': 'BOLETA',
  '07': 'NOTA DE CREDITO',
  '08': 'NOTA DE DEBITO',
};
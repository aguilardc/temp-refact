/**
 * Configuración de mapeo de campos desde MongoDB o config por defecto
 */
export interface FieldMappingConfig {
  _id?: string;
  version: string; // "2.1" para UBL 2.1
  documentType: string; // "FACTURA", "BOLETA", etc.

  fields: FieldMapping[];

  createdAt?: Date;
  updatedAt?: Date;
}

/**
 * Mapeo individual de un campo
 */
export interface FieldMapping {
  // Nombre del campo en el objeto de salida
  targetField: string; // "invoiceNumber", "supplierRuc", etc.

  // Rutas XPath alternativas (sinónimos)
  xpaths: string[]; // ["Invoice/cbc:ID", "Invoice/ID"]

  // Tipo de datos del campo
  dataType: 'string' | 'number' | 'date' | 'boolean';

  // Requerido
  required: boolean;

  // Valor por defecto si no se encuentra
  defaultValue?: any;

  // Descripción del campo
  description?: string;
}

/**
 * Resultado de búsqueda de un campo
 */
export interface FieldSearchResult {
  found: boolean;
  value?: any;
  xpath?: string; // XPath que funcionó
}
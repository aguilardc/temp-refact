/**
 * Constantes de configuración para procesamiento de facturas XML
 */

// Configuración de archivos de factura
export const INVOICE_FILE_CONFIG = {
  MAX_FILE_SIZE: 5 * 1024 * 1024, // 5MB por archivo
  MAX_FILES: 50, // Máximo 50 archivos por solicitud
  MAX_TOTAL_SIZE: 50 * 1024 * 1024, // 50MB total máximo
  ALLOWED_EXTENSIONS: ['.xml'],
  ALLOWED_MIME_TYPES: [
    'application/xml',
    'text/xml',
    'application/x-xml'
  ],
} as const;

// Configuración de mapeo XML a datos estructurados
export const INVOICE_XML_MAPPING = {
  SCHEMA_VERSION: '2.1',
  UBL_NAMESPACE: 'urn:oasis:names:specification:ubl:schema:xsd:Invoice-2',
  CAC_NAMESPACE: 'urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2',
  CBC_NAMESPACE: 'urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2',
  EXT_NAMESPACE: 'urn:oasis:names:specification:ubl:schema:xsd:CommonExtensionComponents-2',
  SAC_NAMESPACE: 'urn:sunat:names:specification:ubl:peru:schema:xsd:SunatAggregateComponents-1',
} as const;

// Constantes de facturación electrónica SUNAT
export const SUNAT_CONSTANTS = {
  DOCUMENT_TYPES: {
    FACTURA: '01',
    BOLETA: '03',
    NOTA_CREDITO: '07',
    NOTA_DEBITO: '08',
  },
  CURRENCY_CODES: {
    PEN: 'PEN',
    USD: 'USD',
    EUR: 'EUR',
  },
  TAX_TYPES: {
    IGV: '1000', // Impuesto General a las Ventas
    ICBPER: '7152', // Impuesto a las Bolsas de Plástico
  },
  DETRACTION_CODES: {
    DETRACCION: '037', // Servicios de transporte de bienes
  },
} as const;

// Configuración de patrones de mapeo XML
export const XML_FIELD_MAPPING = {
  SUPPLIER_RUC: ['cac:AccountingSupplierParty', 'cac:Party', 'cac:PartyIdentification', 'cbc:ID'],
  INVOICE_NUMBER: ['cbc:ID'],
  CUSTOMER_RUC: ['cac:AccountingCustomerParty', 'cac:Party', 'cac:PartyIdentification', 'cbc:ID'],
  ISSUE_DATE: ['cbc:IssueDate'],
  DUE_DATE: ['cbc:DueDate'],
  CURRENCY: ['cbc:DocumentCurrencyCode'],
  TOTAL_AMOUNT: ['cac:LegalMonetaryTotal', 'cbc:TaxInclusiveAmount'],
  TAXABLE_AMOUNT: ['cac:LegalMonetaryTotal', 'cbc:TaxExclusiveAmount'],
  TAX_AMOUNT: ['cac:TaxTotal', 'cbc:TaxAmount'],
} as const;

// Constantes de validación
export const INVOICE_VALIDATION = {
  RUC_LENGTH: { MIN: 8, MAX: 11 },
  RUC_SUPPLIER_LENGTH: { MIN: 11, MAX: 11 },
  INVOICE_NUMBER_LENGTH: { MIN: 1, MAX: 50 },
  CUSTOMER_NAME_LENGTH: { MIN: 1, MAX: 200 },
  CURRENCY_PATTERN: /^[A-Z]{3}$/,
  PERCENTAGE_RANGE: { MIN: 0, MAX: 100 },
  AMOUNT_MIN: 0,
} as const;

// Mensajes de error - Todos en español
export const INVOICE_ERROR_MESSAGES = {
  FILE_MISSING: 'Archivo faltante o no definido',
  FILENAME_MISSING: 'Nombre de archivo faltante o vacío',
  BUFFER_MISSING: 'Buffer del archivo faltante - el archivo puede no haberse subido correctamente',
  FILE_EMPTY: 'El archivo está vacío (0 bytes)',
  INVALID_EXTENSION: 'Extensión de archivo inválida. Solo se permiten archivos XML',
  INVALID_MIMETYPE: 'Tipo MIME inválido. Solo se permiten tipos MIME XML',
  FILE_TOO_LARGE: 'El tamaño del archivo excede el máximo permitido (5MB por archivo)',
  TOTAL_SIZE_EXCEEDED: 'El tamaño total de archivos excede el máximo permitido (50MB total)',
  TOO_MANY_FILES: 'Demasiados archivos subidos. Máximo 50 archivos permitidos',
  INVALID_XML_FORMAT: 'El archivo no parece tener un formato XML válido',
  XML_PARSE_FAILED: 'Falló el análisis del contenido XML - el archivo puede estar corrupto',
  XML_STRUCTURE_INVALID: 'La estructura XML es inválida o está mal formada',
  PROCESSING_ERROR: 'Error inesperado durante el procesamiento',
} as const;

import { FieldMappingConfig } from './types/field-mapping.types';

export const DEFAULT_UBL_21_MAPPING: FieldMappingConfig = {
  version: '2.1',
  documentType: 'UBL',
  fields: [
    {
      targetField: 'invoiceNumber',
      xpaths: ['ID'],
      dataType: 'string',
      required: true,
      description: 'Número de factura (SERIE-CORRELATIVO)',
    },
    {
      targetField: 'documentType',
      xpaths: ['InvoiceTypeCode'],
      dataType: 'string',
      required: true,
      description: 'Código de tipo de documento (01, 03, etc)',
    },
    {
      targetField: 'issueDate',
      xpaths: ['IssueDate'],
      dataType: 'date',
      required: true,
      description: 'Fecha de emisión',
    },
    {
      targetField: 'issueTime',
      xpaths: ['IssueTime'],
      dataType: 'string',
      required: false,
      description: 'Hora de emisión',
    },
    {
      targetField: 'currency',
      xpaths: ['DocumentCurrencyCode'], // ⭐ Sin prefijos
      dataType: 'string',
      required: false,
      defaultValue: 'PEN',
      description: 'Código de moneda',
    },
    {
      targetField: 'supplierRuc',
      xpaths: [
        'AccountingSupplierParty.Party.PartyIdentification.ID', // ⭐ Sin prefijos
      ],
      dataType: 'string',
      required: true,
      description: 'RUC del proveedor',
    },
    {
      targetField: 'supplierName',
      xpaths: [
        'AccountingSupplierParty.Party.PartyLegalEntity.RegistrationName',
      ],
      dataType: 'string',
      required: false,
      description: 'Razón social del proveedor',
    },
    {
      targetField: 'clientRuc',
      xpaths: [
        'AccountingCustomerParty.Party.PartyIdentification.ID',
      ],
      dataType: 'string',
      required: true,
      description: 'RUC del cliente',
    },
    {
      targetField: 'clientName',
      xpaths: [
        'AccountingCustomerParty.Party.PartyLegalEntity.RegistrationName',
      ],
      dataType: 'string',
      required: false,
      description: 'Razón social del cliente',
    },
    {
      targetField: 'subtotal',
      xpaths: [
        'LegalMonetaryTotal.LineExtensionAmount',
      ],
      dataType: 'number',
      required: true,
      description: 'Subtotal de la factura',
    },
    {
      targetField: 'total',
      xpaths: [
        'LegalMonetaryTotal.PayableAmount',
      ],
      dataType: 'number',
      required: true,
      description: 'Monto total de la factura',
    },
    {
      targetField: 'tax',
      xpaths: [
        'TaxTotal.TaxAmount',
      ],
      dataType: 'number',
      required: false,
      description: 'Monto de impuestos (IGV)',
    },
    {
      targetField: 'detraction',
      xpaths: [
        'LegalMonetaryTotal.PrepaidAmount', // ⭐ Sin prefijos
      ],
      dataType: 'number',
      required: false,
      description: 'Monto de detracción',
    },
    {
      targetField: 'detractionCode',
      xpaths: [
        'PaymentMeans.PaymentID', // ⭐ Sin prefijos
      ],
      dataType: 'string',
      required: false,
      description: 'Código de detracción',
    },
  ],
};

export const FIELD_NAMES_ES: Record<string, string> = {
  invoiceNumber: 'número de factura',
  documentType: 'tipo de documento',
  issueDate: 'fecha de emisión',
  issueTime: 'hora de emisión',
  currency: 'moneda',
  supplierRuc: 'RUC del proveedor',
  supplierName: 'nombre del proveedor',
  clientRuc: 'RUC del cliente',
  clientName: 'nombre del cliente',
  subtotal: 'subtotal',
  total: 'total',
  tax: 'impuesto',
  detraction: 'detracción',
  detractionCode: 'código de detracción',
};
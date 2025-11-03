import {XMLParser} from 'fast-xml-parser';
import {DOCUMENT_TYPE_NAMES, ParsedInvoiceData, ParseResult} from './types/xml-parser.types';
import {FieldMappingService} from './field-mapping.service';
import {FIELD_NAMES_ES} from '../config/default-field-mapping.config';

/**
 * Servicio para parsear XML de facturas electrónicas peruanas
 * Soporta formato UBL 2.1 de SUNAT
 * Usa FieldMappingService para mapeo dinámico de campos
 */
export class XMLParserService {
  private readonly parser: XMLParser;
  private readonly fieldMapper: FieldMappingService;
  private readonly MAX_XML_SIZE = 5 * 1024 * 1024; // 5MB

  constructor(fieldMapper?: FieldMappingService) {
    this.parser = new XMLParser({
      ignoreAttributes: false,
      attributeNamePrefix: '@_',
      allowBooleanAttributes: true,
      parseAttributeValue: false,
      parseTagValue: false,
      trimValues: true,
      removeNSPrefix: true,
    });

    this.fieldMapper = fieldMapper || new FieldMappingService();
  }

  async parse(xmlString: string): Promise<ParseResult> {
    try {
      const validationError = this.validateInput(xmlString);
      if (validationError) {
        return { success: false, error: validationError };
      }

      const parsed = this.parser.parse(xmlString);

      if (!parsed || !parsed.Invoice) {
        return {
          success: false,
          error: 'XML no contiene elemento Invoice válido'
        };
      }

      const data = this.extractInvoiceDataWithMapper(parsed.Invoice);
      const missingFields = this.fieldMapper.validateRequiredFields(parsed.Invoice);
      if (missingFields.length > 0) {
        const translatedFields = missingFields.map(
          field => FIELD_NAMES_ES[field] || field
        );
        return {
          success: false,
          error: `Campo requerido faltante: ${translatedFields.join(', ')}`
        };
      }

      return {success: true, data: data as ParsedInvoiceData};

    } catch (error) {
      return {
        success: false,
        error: `Error al parsear XML: ${error.message}`
      };
    }
  }

  async parseFromBase64(base64String: string): Promise<ParseResult> {
    try {
      if (!/^[A-Za-z0-9+/=]+$/.test(base64String)) {
        return {
          success: false,
          error: 'Formato base64 inválido'
        };
      }

      const xmlString = Buffer.from(base64String, 'base64').toString('utf-8');
      return await this.parse(xmlString);

    } catch (error) {
      return {
        success: false,
        error: `Error al decodificar base64: ${error.message}`
      };
    }
  }

  private validateInput(xmlString: string): string | null {
    if (!xmlString || xmlString.trim().length === 0) {
      return 'XML vacío';
    }

    if (xmlString.length > this.MAX_XML_SIZE) {
      return 'XML excede el tamaño máximo permitido';
    }

    if (!xmlString.trim().startsWith('<?xml')) {
      return 'XML con formato inválido';
    }

    return null;
  }

  private extractInvoiceDataWithMapper(invoice: any): Partial<ParsedInvoiceData> {
    const rawData = this.fieldMapper.extractAllFields(invoice);
    const data: Partial<ParsedInvoiceData> = { ...rawData };

    // Separar serie y correlativo
    if (data.invoiceNumber) {
      const [serie, correlativo] = String(data.invoiceNumber).split('-');
      data.serie = serie;
      data.correlativo = correlativo;
    }

    // Crear timestamp combinado
    if (data.issueDate) {
      data.issuedAt = data.issueTime
        ? `${data.issueDate}T${data.issueTime}`
        : data.issueDate;
    }

    // Mapear nombre del tipo de documento
    if (data.documentType) {
      data.documentTypeName = DOCUMENT_TYPE_NAMES[data.documentType] || 'DESCONOCIDO';
    }

    return data;
  }

  useCustomMapping(config: any): void {
    this.fieldMapper.loadCustomConfig(config);
  }
}
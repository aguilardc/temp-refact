// src/invoice/v2/services/field-mapping.service.ts

import {
  FieldMappingConfig,
  FieldMapping,
  FieldSearchResult
} from '../config/types/field-mapping.types';
import { DEFAULT_UBL_21_MAPPING } from '../config/default-field-mapping.config';

/**
 * Servicio para mapear campos desde XML usando configuración dinámica
 * Soporta configuración desde MongoDB o usa configuración por defecto
 */
export class FieldMappingService {
  private configs: Map<string, FieldMappingConfig> = new Map();
  private currentConfig: FieldMappingConfig;

  constructor() {
    // Cargar configuración por defecto
    this.loadDefaultConfigs();
    this.currentConfig = DEFAULT_UBL_21_MAPPING;
  }

  /**
   * Carga las configuraciones por defecto
   */
  private loadDefaultConfigs(): void {
    const key = this.getConfigKey(
      DEFAULT_UBL_21_MAPPING.version,
      DEFAULT_UBL_21_MAPPING.documentType
    );
    this.configs.set(key, DEFAULT_UBL_21_MAPPING);
  }

  /**
   * Obtiene una configuración por versión y tipo de documento
   * @param version - Versión del UBL (ej: "2.1")
   * @param documentType - Tipo de documento (ej: "UBL", "FACTURA")
   */
  async getConfig(version: string, documentType: string): Promise<FieldMappingConfig> {
    const key = this.getConfigKey(version, documentType);

    // Buscar en caché local
    const cached = this.configs.get(key);
    if (cached) {
      return cached;
    }

    // TODO: Aquí iría la lógica para cargar desde MongoDB
    // const configFromDb = await this.loadFromMongoDB(version, documentType);
    // if (configFromDb) {
    //   this.configs.set(key, configFromDb);
    //   return configFromDb;
    // }

    // Fallback a configuración por defecto
    return DEFAULT_UBL_21_MAPPING;
  }

  /**
   * Carga una configuración personalizada
   * @param config - Configuración personalizada
   */
  loadCustomConfig(config: FieldMappingConfig): void {
    const key = this.getConfigKey(config.version, config.documentType);
    this.configs.set(key, config);
    this.currentConfig = config;
  }

  /**
   * Genera una clave única para una configuración
   */
  private getConfigKey(version: string, documentType: string): string {
    return `${version}-${documentType}`;
  }

  /**
   * Busca un campo en el XML parseado usando el mapping
   * @param parsedXml - XML parseado como objeto
   * @param targetField - Nombre del campo a buscar (ej: "invoiceNumber")
   */
  findField(parsedXml: any, targetField: string): FieldSearchResult {
    const mapping = this.currentConfig.fields.find(f => f.targetField === targetField);

    if (!mapping) {
      return { found: false };
    }

    // Intentar cada xpath alternativo
    for (const xpath of mapping.xpaths) {
      const value = this.getValueByXPath(parsedXml, xpath);

      if (value !== undefined && value !== null) {
        // Aplicar transformación según el tipo de dato
        const transformedValue = this.transformValue(value, mapping.dataType);

        return {
          found: true,
          value: transformedValue,
          xpath,
        };
      }
    }

    // Si no se encontró pero tiene valor por defecto
    if (mapping.defaultValue !== undefined) {
      return {
        found: true,
        value: mapping.defaultValue,
        xpath: 'default',
      };
    }

    return { found: false };
  }

  /**
   * Obtiene un valor del objeto usando una ruta tipo XPath
   * Soporta notación de punto: "Parent.Child.Value"
   */
  private getValueByXPath(obj: any, xpath: string): any {
    const keys = xpath.split('.');
    let current = obj;

    for (const key of keys) {
      if (!current || typeof current !== 'object') {
        return undefined;
      }
      current = current[key];
    }

    if (current === null || current === undefined) {
      return undefined;
    }

    // Si es un objeto con #text (formato fast-xml-parser)
    if (typeof current === 'object' && '#text' in current) {
      const textValue = String(current['#text']).trim();
      return textValue.length > 0 ? textValue : undefined;
    }

    // Si es un objeto vacío o solo con atributos
    if (typeof current === 'object' && !Array.isArray(current)) {
      // Verificar si tiene alguna propiedad que no sea atributo
      const hasNonAttributeProps = Object.keys(current).some(
        k => !k.startsWith('@_') && k !== '#text'
      );
      if (!hasNonAttributeProps) {
        return undefined;
      }
    }

    // Si es un primitivo, convertir a string y validar
    const stringValue = String(current).trim();
    return stringValue.length > 0 ? stringValue : undefined;
  }

  /**
   * Transforma un valor según el tipo de dato especificado
   */
  private transformValue(value: any, dataType: string): any {
    switch (dataType) {
      case 'number':
        return this.parseNumber(value);

      case 'boolean':
        return this.parseBoolean(value);

      case 'date':
        return this.parseDate(value);

      case 'string':
      default:
        return String(value).trim();
    }
  }

  /**
   * Convierte un valor a número
   */
  private parseNumber(value: any): number {
    if (typeof value === 'number') {
      return value;
    }

    const cleaned = String(value).replace(/[^0-9.-]/g, '');
    const parsed = parseFloat(cleaned);

    return isNaN(parsed) ? 0 : parsed;
  }

  /**
   * Convierte un valor a booleano
   */
  private parseBoolean(value: any): boolean {
    if (typeof value === 'boolean') {
      return value;
    }

    const str = String(value).toLowerCase().trim();
    return str === 'true' || str === '1' || str === 'yes';
  }

  /**
   * Convierte un valor a fecha (mantiene como string ISO)
   */
  private parseDate(value: any): string {
    return String(value).trim();
  }

  /**
   * Valida que todos los campos requeridos estén presentes
   * @param parsedXml - XML parseado
   * @returns Array con nombres de campos faltantes
   */
  validateRequiredFields(parsedXml: any): string[] {
    const missingFields: string[] = [];

    for (const mapping of this.currentConfig.fields) {
      if (mapping.required) {
        const result = this.findField(parsedXml, mapping.targetField);

        if (!result.found) {
          missingFields.push(mapping.targetField);
        }
      }
    }

    return missingFields;
  }

  /**
   * Extrae todos los campos del XML usando el mapping
   * @param parsedXml - XML parseado
   * @returns Objeto con todos los campos extraídos
   */
  extractAllFields(parsedXml: any): Record<string, any> {
    const data: Record<string, any> = {};

    for (const mapping of this.currentConfig.fields) {
      const result = this.findField(parsedXml, mapping.targetField);

      if (result.found) {
        data[mapping.targetField] = result.value;
      }
    }

    return data;
  }

  /**
   * Obtiene el mapeo de un campo específico
   * @param targetField - Nombre del campo
   */
  getFieldMapping(targetField: string): FieldMapping | undefined {
    return this.currentConfig.fields.find(f => f.targetField === targetField);
  }

  /**
   * Obtiene todos los campos requeridos
   */
  getRequiredFields(): string[] {
    return this.currentConfig.fields
      .filter(f => f.required)
      .map(f => f.targetField);
  }

  /**
   * Obtiene la configuración actual
   */
  getCurrentConfig(): FieldMappingConfig {
    return this.currentConfig;
  }

  /**
   * TODO: Método para cargar configuración desde MongoDB
   * @param version - Versión del UBL
   * @param documentType - Tipo de documento
   */
  private async loadFromMongoDB(
    version: string,
    documentType: string
  ): Promise<FieldMappingConfig | null> {
    // Placeholder para implementación futura con MongoDB
    // const db = await connectToMongoDB();
    // const config = await db.collection('field_mappings').findOne({
    //   version,
    //   documentType,
    // });
    // return config;

    return null;
  }
}
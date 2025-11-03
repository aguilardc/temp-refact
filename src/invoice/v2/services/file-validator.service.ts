import { XMLParser, XMLValidator } from 'fast-xml-parser';
import {
  FileValidationResult,
  ValidationError,
  ValidationWarning,
  FileMetadata,
  FileValidationOptions,
} from './types/file-validator.types';

/**
 * Servicio para validar archivos XML antes de parsearlos
 * Valida formato, tamaño, encoding, estructura UBL, etc.
 */
export class FileValidatorService {
  private readonly DEFAULT_MAX_SIZE = 5 * 1024 * 1024; // 5MB
  private readonly ALLOWED_ENCODINGS = ['UTF-8', 'ISO-8859-1', 'UTF-16'];
  private readonly STANDARD_VERSIONS = ['1.0', '1.1'];

  private readonly parser: XMLParser;

  constructor() {
    this.parser = new XMLParser({
      ignoreAttributes: false,
      attributeNamePrefix: '@_',
      removeNSPrefix: false, // Mantener prefijos para validar namespaces
    });
  }

  /**
   * Valida un archivo XML string
   * @param xmlContent - Contenido XML como string
   * @param options - Opciones de validación
   */
  validate(
    xmlContent: string,
    options?: FileValidationOptions
  ): FileValidationResult {
    const errors: ValidationError[] = [];
    const warnings: ValidationWarning[] = [];
    const metadata: FileMetadata = {
      size: 0,
    };

    // Validar entrada básica
    if (!this.validateInput(xmlContent, errors)) {
      return { valid: false, errors, warnings, metadata };
    }

    // Validar tamaño
    metadata.size = Buffer.byteLength(xmlContent, 'utf-8');
    const maxSize = options?.maxSizeBytes || this.DEFAULT_MAX_SIZE;

    if (!this.validateSize(metadata.size, maxSize, errors)) {
      return { valid: false, errors, warnings, metadata };
    }

    // Extraer metadata del XML
    this.extractMetadata(xmlContent, metadata, warnings);

    // Validar encoding
    this.validateEncoding(metadata.encoding, options, errors, warnings);

    // Validar versión XML
    this.validateVersion(metadata.xmlVersion, warnings);

    // Validar que sea XML bien formado
    if (!this.validateXMLFormat(xmlContent, errors)) {
      return { valid: false, errors, warnings, metadata };
    }

    // Validar estructura UBL
    this.validateUBLStructure(xmlContent, metadata, errors, warnings);

    // Validar firma digital
    this.validateSignature(xmlContent, metadata, options, errors, warnings);

    // Validar caracteres especiales
    this.validateCharacters(xmlContent, warnings);

    // En modo estricto, las advertencias se convierten en errores
    if (options?.strictMode && warnings.length > 0) {
      warnings.forEach(warning => {
        errors.push({
          code: warning.code,
          message: warning.message,
        });
      });
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings,
      metadata,
    };
  }

  /**
   * Valida un Buffer
   * @param buffer - Buffer con contenido XML
   * @param options - Opciones de validación
   */
  validateBuffer(
    buffer: Buffer,
    options?: FileValidationOptions
  ): FileValidationResult {
    const xmlContent = buffer.toString('utf-8');
    return this.validate(xmlContent, options);
  }

  /**
   * Valida entrada básica
   */
  private validateInput(xmlContent: string, errors: ValidationError[]): boolean {
    if (xmlContent === null || xmlContent === undefined) {
      errors.push({
        code: 'EMPTY_FILE',
        message: 'El contenido XML es nulo o indefinido',
      });
      return false;
    }

    if (typeof xmlContent !== 'string') {
      errors.push({
        code: 'INVALID_TYPE',
        message: 'El contenido debe ser un string',
      });
      return false;
    }

    if (xmlContent.trim().length === 0) {
      errors.push({
        code: 'EMPTY_FILE',
        message: 'El archivo XML está vacío',
      });
      return false;
    }

    return true;
  }

  /**
   * Valida tamaño del archivo
   */
  private validateSize(
    size: number,
    maxSize: number,
    errors: ValidationError[]
  ): boolean {
    if (size > maxSize) {
      errors.push({
        code: 'FILE_TOO_LARGE',
        message: `El archivo excede el tamaño máximo permitido de ${this.formatBytes(maxSize)}`,
      });
      return false;
    }

    return true;
  }

  /**
   * Extrae metadata del XML
   */
  private extractMetadata(
    xmlContent: string,
    metadata: FileMetadata,
    warnings: ValidationWarning[]
  ): void {
    // Extraer versión XML
    const versionMatch = xmlContent.match(/<?xml\s+version=["']([^"']+)["']/i);
    if (versionMatch) {
      metadata.xmlVersion = versionMatch[1];
    }

    // Extraer encoding
    const encodingMatch = xmlContent.match(/encoding=["']([^"']+)["']/i);
    if (encodingMatch) {
      metadata.encoding = encodingMatch[1];
    }

    // Detectar elemento raíz
    const rootMatch = xmlContent.match(/<([a-zA-Z0-9:_-]+)[\s>]/);
    if (rootMatch) {
      metadata.rootElement = rootMatch[1].replace(/^[^:]*:/, ''); // Remover prefix
    }

    // Detectar firma digital
    metadata.hasSignature = xmlContent.includes('<ds:Signature') ||
      xmlContent.includes('<Signature');
  }

  /**
   * Valida encoding
   */
  private validateEncoding(
    encoding: string | undefined,
    options: FileValidationOptions | undefined,
    errors: ValidationError[],
    warnings: ValidationWarning[]
  ): void {
    if (!encoding) {
      return; // Sin encoding especificado es válido (se asume UTF-8)
    }

    const allowedEncodings = options?.allowedEncodings || this.ALLOWED_ENCODINGS;
    const normalizedEncoding = encoding.toUpperCase();

    if (!allowedEncodings.map(e => e.toUpperCase()).includes(normalizedEncoding)) {
      if (options?.strictMode) {
        errors.push({
          code: 'INVALID_ENCODING',
          message: `Encoding '${encoding}' no permitido. Encodings permitidos: ${allowedEncodings.join(', ')}`,
        });
      } else {
        warnings.push({
          code: 'NON_STANDARD_ENCODING',
          message: `Encoding '${encoding}' no es estándar. Se recomienda usar: ${allowedEncodings.join(', ')}`,
        });
      }
    }
  }

  /**
   * Valida versión XML
   */
  private validateVersion(
    version: string | undefined,
    warnings: ValidationWarning[]
  ): void {
    if (!version) {
      return;
    }

    if (!this.STANDARD_VERSIONS.includes(version)) {
      warnings.push({
        code: 'NON_STANDARD_VERSION',
        message: `Versión XML '${version}' no es estándar. Se recomienda 1.0 o 1.1`,
      });
    }
  }

  /**
   * Valida que el XML esté bien formado
   */
  private validateXMLFormat(
    xmlContent: string,
    errors: ValidationError[]
  ): boolean {
    // Verificar que comience con declaración XML o elemento raíz
    const trimmed = xmlContent.trim();
    if (!trimmed.startsWith('<?xml') && !trimmed.startsWith('<')) {
      errors.push({
        code: 'INVALID_FORMAT',
        message: 'El contenido no tiene formato XML válido',
      });
      return false;
    }

    // Usar fast-xml-parser para validar
    const validationResult = XMLValidator.validate(xmlContent, {
      allowBooleanAttributes: true,
    });

    if (validationResult !== true) {
      errors.push({
        code: 'MALFORMED_XML',
        message: `XML mal formado: ${validationResult.err.msg}`,
      });
      return false;
    }

    return true;
  }

  /**
   * Valida estructura UBL
   */
  private validateUBLStructure(
    xmlContent: string,
    metadata: FileMetadata,
    errors: ValidationError[],
    warnings: ValidationWarning[]
  ): void {
    // Validar elemento raíz Invoice
    if (metadata.rootElement !== 'Invoice') {
      errors.push({
        code: 'INVALID_ROOT_ELEMENT',
        message: `Elemento raíz debe ser 'Invoice', encontrado: '${metadata.rootElement || 'ninguno'}'`,
      });
      return;
    }

    // Validar namespaces UBL
    const hasUBLNamespace = xmlContent.includes('urn:oasis:names:specification:ubl:schema:xsd:Invoice');

    if (!hasUBLNamespace) {
      warnings.push({
        code: 'MISSING_NAMESPACE',
        message: 'No se encontró el namespace UBL estándar',
      });
    }
  }

  /**
   * Valida firma digital
   */
  private validateSignature(
    xmlContent: string,
    metadata: FileMetadata,
    options: FileValidationOptions | undefined,
    errors: ValidationError[],
    warnings: ValidationWarning[]
  ): void {
    if (!options?.requireSignature) {
      return;
    }

    if (!metadata.hasSignature) {
      if (options.strictMode) {
        errors.push({
          code: 'MISSING_SIGNATURE',
          message: 'El documento XML debe tener firma digital',
        });
      } else {
        warnings.push({
          code: 'MISSING_SIGNATURE',
          message: 'Se recomienda que el documento tenga firma digital',
        });
      }
    }
  }

  /**
   * Valida caracteres especiales
   */
  private validateCharacters(
    xmlContent: string,
    warnings: ValidationWarning[]
  ): void {
    // Detectar caracteres de control (excepto tab, newline, carriage return)
    const controlCharsRegex = /[\x00-\x08\x0B-\x0C\x0E-\x1F]/;

    if (controlCharsRegex.test(xmlContent)) {
      warnings.push({
        code: 'CONTROL_CHARACTERS',
        message: 'El XML contiene caracteres de control no permitidos',
      });
    }
  }

  /**
   * Formatea bytes a formato legible
   */
  private formatBytes(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(2)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }
}
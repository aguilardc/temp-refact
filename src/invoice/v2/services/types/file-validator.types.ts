/**
 * Resultado de validación de archivo
 */
export interface FileValidationResult {
  valid: boolean;
  errors: ValidationError[];
  warnings: ValidationWarning[];
  metadata?: FileMetadata;
}

/**
 * Error de validación
 */
export interface ValidationError {
  code: string;
  message: string;
  field?: string;
}

/**
 * Advertencia de validación
 */
export interface ValidationWarning {
  code: string;
  message: string;
}

/**
 * Metadata del archivo
 */
export interface FileMetadata {
  size: number;
  encoding?: string;
  xmlVersion?: string;
  hasSignature?: boolean;
  rootElement?: string;
}

/**
 * Opciones de validación
 */
export interface FileValidationOptions {
  maxSizeBytes?: number;
  allowedEncodings?: string[];
  requireSignature?: boolean;
  strictMode?: boolean;
}
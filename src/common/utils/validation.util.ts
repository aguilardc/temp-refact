/**
 * Utilidades para validación de datos en controladores
 */

export const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export interface ValidationError {
  cid: string;
  message: string;
}

export class ValidationUtils {
  /**
   * Valida que una lista de CIDs tengan formato UUID válido
   * @param cids Lista de CIDs a validar
   * @returns Array de errores de validación
   */
  static validateUUIDs(cids: string[]): ValidationError[] {
    const errors: ValidationError[] = [];
    
    for (const cid of cids) {
      if (!UUID_REGEX.test(cid)) {
        errors.push({
          cid: cid,
          message: `El CID ${cid} no tiene un formato UUID válido`
        });
      }
    }
    
    return errors;
  }

  /**
   * Valida que un solo CID tenga formato UUID válido
   * @param cid CID a validar
   * @returns Error de validación o null si es válido
   */
  static validateSingleUUID(cid: string): ValidationError | null {
    if (!UUID_REGEX.test(cid)) {
      return {
        cid: cid,
        message: `El CID ${cid} no tiene un formato UUID válido`
      };
    }
    return null;
  }

  /**
   * Verifica si un CID tiene formato UUID válido
   * @param cid CID a validar
   * @returns true si es válido, false si no
   */
  static isValidUUID(cid: string): boolean {
    return UUID_REGEX.test(cid);
  }

  /**
   * Verifica si hay errores de validación UUID
   * @param cids Lista de CIDs a validar
   * @returns true si hay errores, false si no
   */
  static hasUUIDValidationErrors(cids: string[]): boolean {
    return this.validateUUIDs(cids).length > 0;
  }
}

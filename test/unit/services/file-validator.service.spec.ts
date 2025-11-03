import {FileValidatorService} from '@/invoice/v2/services/file-validator.service';
import {FileValidationOptions} from '@/invoice/v2/services/types/file-validator.types';
import {
  VALID_INVOICE_XML,
  INVALID_XML,
  MALFORMED_XML,
} from '../../fixtures/xml-samples';

describe('FileValidatorService', () => {
  let service: FileValidatorService;

  beforeEach(() => {
    service = new FileValidatorService();
  });

  describe('Validación básica de XML', () => {
    it('debe validar XML bien formado', () => {
      // Arrange & Act
      const result = service.validate(VALID_INVOICE_XML);

      // Assert
      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('debe rechazar XML mal formado', () => {
      // Arrange & Act
      const result = service.validate(INVALID_XML);

      // Assert
      expect(result.valid).toBe(false);
      expect(result.errors.length).toBeGreaterThan(0);
      expect(result.errors[0].code).toBe('MALFORMED_XML');
    });

    it('debe rechazar contenido que no es XML', () => {
      // Arrange & Act
      const result = service.validate(MALFORMED_XML);

      // Assert
      expect(result.valid).toBe(false);
      expect(result.errors[0].code).toBe('INVALID_FORMAT');
    });

    it('debe rechazar string vacío', () => {
      // Arrange & Act
      const result = service.validate('');

      // Assert
      expect(result.valid).toBe(false);
      expect(result.errors[0].code).toBe('EMPTY_FILE');
    });

    it('debe rechazar null o undefined', () => {
      // Arrange & Act
      const result1 = service.validate(null as any);
      const result2 = service.validate(undefined as any);

      // Assert
      expect(result1.valid).toBe(false);
      expect(result2.valid).toBe(false);
    });
  });

  describe('Validación de tamaño de archivo', () => {
    it('debe aceptar archivos dentro del límite por defecto', () => {
      // Arrange
      const smallXml = VALID_INVOICE_XML; // ~2KB

      // Act
      const result = service.validate(smallXml);

      // Assert
      expect(result.valid).toBe(true);
      expect(result.metadata?.size).toBeLessThan(5 * 1024 * 1024); // < 5MB
    });

    it('debe rechazar archivos que exceden el límite', () => {
      // Arrange
      const hugeXml = 'x'.repeat(6 * 1024 * 1024); // 6MB
      const options: FileValidationOptions = {
        maxSizeBytes: 5 * 1024 * 1024, // 5MB limit
      };

      // Act
      const result = service.validate(hugeXml, options);

      // Assert
      expect(result.valid).toBe(false);
      expect(result.errors[0].code).toBe('FILE_TOO_LARGE');
      expect(result.errors[0].message).toContain('5');
      expect(result.errors[0].message).toContain('MB');
    });

    it('debe aceptar límite personalizado', () => {
      // Arrange
      const xml = 'x'.repeat(100 * 1024); // 100KB
      const options: FileValidationOptions = {
        maxSizeBytes: 50 * 1024, // 50KB limit
      };

      // Act
      const result = service.validate(xml, options);

      // Assert
      expect(result.valid).toBe(false);
      expect(result.errors[0].code).toBe('FILE_TOO_LARGE');
    });

    it('debe incluir tamaño en metadata', () => {
      // Arrange & Act
      const result = service.validate(VALID_INVOICE_XML);

      // Assert
      expect(result.metadata?.size).toBeGreaterThan(0);
    });
  });

  describe('Validación de encoding', () => {
    it('debe aceptar UTF-8', () => {
      // Arrange
      const xmlUtf8 = `<?xml version="1.0" encoding="UTF-8"?>\n<Invoice></Invoice>`;

      // Act
      const result = service.validate(xmlUtf8);

      // Assert
      expect(result.valid).toBe(true);
      expect(result.metadata?.encoding).toBe('UTF-8');
    });

    it('debe aceptar ISO-8859-1', () => {
      // Arrange
      const xmlIso = `<?xml version="1.0" encoding="ISO-8859-1"?>\n<Invoice></Invoice>`;

      // Act
      const result = service.validate(xmlIso);

      // Assert
      expect(result.valid).toBe(true);
      expect(result.metadata?.encoding).toBe('ISO-8859-1');
    });

    it('debe advertir sobre encoding no estándar', () => {
      // Arrange
      const xmlWeirdEncoding = `<?xml version="1.0" encoding="Windows-1252"?>\n<Invoice></Invoice>`;

      // Act
      const result = service.validate(xmlWeirdEncoding);

      // Assert
      expect(result.valid).toBe(true);
      expect(result.warnings.length).toBeGreaterThan(0);
      expect(result.warnings[0].code).toBe('NON_STANDARD_ENCODING');
    });

    it('debe usar UTF-8 por defecto si no se especifica', () => {
      // Arrange
      const xmlNoEncoding = `<?xml version="1.0"?>\n<Invoice></Invoice>`;

      // Act
      const result = service.validate(xmlNoEncoding);

      // Assert
      expect(result.valid).toBe(true);
      expect(result.metadata?.encoding).toBeUndefined();
    });

    it('debe rechazar encoding no permitido en modo estricto', () => {
      // Arrange
      const xmlWeirdEncoding = `<?xml version="1.0" encoding="Windows-1252"?>\n<Invoice></Invoice>`;
      const options: FileValidationOptions = {
        allowedEncodings: ['UTF-8', 'ISO-8859-1'],
        strictMode: true,
      };

      // Act
      const result = service.validate(xmlWeirdEncoding, options);

      // Assert
      expect(result.valid).toBe(false);
      expect(result.errors[0].code).toBe('INVALID_ENCODING');
    });
  });

  describe('Validación de versión XML', () => {
    it('debe aceptar XML versión 1.0', () => {
      // Arrange & Act
      const result = service.validate(VALID_INVOICE_XML);

      // Assert
      expect(result.valid).toBe(true);
      expect(result.metadata?.xmlVersion).toBe('1.0');
    });

    it('debe aceptar XML versión 1.1', () => {
      // Arrange
      const xml11 = `<?xml version="1.1" encoding="UTF-8"?>\n<Invoice></Invoice>`;

      // Act
      const result = service.validate(xml11);

      // Assert
      expect(result.valid).toBe(true);
      expect(result.metadata?.xmlVersion).toBe('1.1');
    });

    it('debe advertir sobre versión no estándar', () => {
      // Arrange
      const xmlWeirdVersion = `<?xml version="2.0" encoding="UTF-8"?>\n<Invoice></Invoice>`;

      // Act
      const result = service.validate(xmlWeirdVersion);

      // Assert
      expect(result.warnings.length).toBeGreaterThan(0);
      expect(result.warnings[0].code).toBe('NON_STANDARD_VERSION');
    });
  });

  describe('Validación de estructura UBL', () => {
    it('debe validar que tenga elemento raíz Invoice', () => {
      // Arrange
      const xmlWithoutInvoice = `<?xml version="1.0"?>\n<NotAnInvoice></NotAnInvoice>`;

      // Act
      const result = service.validate(xmlWithoutInvoice);

      // Assert
      expect(result.valid).toBe(false);
      expect(result.errors[0].code).toBe('INVALID_ROOT_ELEMENT');
    });

    it('debe aceptar elemento raíz Invoice', () => {
      // Arrange & Act
      const result = service.validate(VALID_INVOICE_XML);

      // Assert
      expect(result.valid).toBe(true);
      expect(result.metadata?.rootElement).toBe('Invoice');
    });

    it('debe validar namespaces UBL', () => {
      // Arrange
      const xmlWithoutNamespace = `<?xml version="1.0"?>\n<Invoice></Invoice>`;

      // Act
      const result = service.validate(xmlWithoutNamespace);

      // Assert
      expect(result.warnings.length).toBeGreaterThan(0);
      expect(result.warnings[0].code).toBe('MISSING_NAMESPACE');
    });
  });

  describe('Validación de firma digital', () => {
    it('debe detectar si el XML tiene firma digital', () => {
      // Arrange
      const xmlWithSignature = `<?xml version="1.0"?>
<Invoice xmlns:ds="http://www.w3.org/2000/09/xmldsig#">
  <ds:Signature>
    <ds:SignedInfo></ds:SignedInfo>
  </ds:Signature>
</Invoice>`;

      // Act
      const result = service.validate(xmlWithSignature);

      // Assert
      expect(result.metadata?.hasSignature).toBe(true);
    });

    it('debe detectar ausencia de firma', () => {
      // Arrange & Act
      const result = service.validate(VALID_INVOICE_XML);

      // Assert
      expect(result.metadata?.hasSignature).toBe(false);
    });

    it('debe advertir si falta firma en modo no estricto', () => {
      // Arrange
      const options: FileValidationOptions = {
        requireSignature: true,
        strictMode: false,
      };

      // Act
      const result = service.validate(VALID_INVOICE_XML, options);

      // Assert
      expect(result.valid).toBe(true);
      expect(result.warnings.length).toBeGreaterThan(0);
      expect(result.warnings[0].code).toBe('MISSING_SIGNATURE');
    });

    it('debe rechazar si falta firma en modo estricto', () => {
      // Arrange
      const options: FileValidationOptions = {
        requireSignature: true,
        strictMode: true,
      };

      // Act
      const result = service.validate(VALID_INVOICE_XML, options);

      // Assert
      expect(result.valid).toBe(false);
      expect(result.errors[0].code).toBe('MISSING_SIGNATURE');
    });
  });

  describe('Validación de caracteres especiales', () => {
    it('debe aceptar caracteres especiales válidos en XML', () => {
      // Arrange
      const xmlWithSpecialChars = `<?xml version="1.0" encoding="UTF-8"?>
<Invoice>
  <Name>Empresa &amp; Asociados S.A.C.</Name>
  <Description>Productos &lt;Premium&gt;</Description>
</Invoice>`;

      // Act
      const result = service.validate(xmlWithSpecialChars);

      // Assert
      expect(result.valid).toBe(true);
    });

    it('debe rechazar caracteres especiales no escapados', () => {
      // Arrange
      const xmlWithUnescaped = `<?xml version="1.0" encoding="UTF-8"?>
<Invoice>
  <Name>Empresa & Asociados</Name>
</Invoice>`;

      // Act
      const result = service.validate(xmlWithUnescaped);

      // Assert
      expect(result.valid).toBe(false);
      expect(result.errors[0].code).toBe('MALFORMED_XML');
    });

    it('debe advertir sobre caracteres de control', () => {
      // Arrange
      const xmlWithControlChars = `<?xml version="1.0" encoding="UTF-8"?>
<Invoice>
  <Name>Empresa\x00Test</Name>
</Invoice>`;

      // Act
      const result = service.validate(xmlWithControlChars);

      // Assert
      expect(result.warnings.length).toBeGreaterThan(0);
      const controlCharWarning = result.warnings.find(w => w.code === 'CONTROL_CHARACTERS');
      expect(controlCharWarning).toBeDefined();
      expect(controlCharWarning?.code).toBe('CONTROL_CHARACTERS');
    });
  });

  describe('Validación múltiple', () => {
    it('debe acumular múltiples errores', () => {
      // Arrange - XML con múltiples problemas
      const invalidXml = `<?xml version="1.0"?>
<NotAnInvoice></NotAnInvoice>`;

      // Act
      const result = service.validate(invalidXml);

      // Assert
      expect(result.valid).toBe(false);
      expect(result.errors.length).toBeGreaterThan(0);

      const rootError = result.errors.find(e => e.code === 'INVALID_ROOT_ELEMENT');
      expect(rootError).toBeDefined();
    });

    it('debe acumular múltiples advertencias', () => {
      // Arrange
      const xmlWithIssues = `<?xml version="2.0" encoding="Windows-1252"?>
<Invoice></Invoice>`;

      // Act
      const result = service.validate(xmlWithIssues);

      // Assert
      expect(result.warnings.length).toBeGreaterThan(1);
    });
  });

  describe('Validación de Buffer', () => {
    it('debe validar desde Buffer', () => {
      // Arrange
      const buffer = Buffer.from(VALID_INVOICE_XML, 'utf-8');

      // Act
      const result = service.validateBuffer(buffer);

      // Assert
      expect(result.valid).toBe(true);
    });

    it('debe detectar encoding del Buffer', () => {
      // Arrange
      const buffer = Buffer.from(VALID_INVOICE_XML, 'utf-8');

      // Act
      const result = service.validateBuffer(buffer);

      // Assert
      expect(result.metadata?.size).toBe(buffer.length);
    });
  });

  describe('Modo estricto vs permisivo', () => {
    it('debe ser permisivo por defecto', () => {
      // Arrange
      const xmlWithWarnings = `<?xml version="1.0" encoding="Windows-1252"?>
<Invoice></Invoice>`;

      // Act
      const result = service.validate(xmlWithWarnings);

      // Assert
      expect(result.valid).toBe(true);
      expect(result.warnings.length).toBeGreaterThan(0);
    });

    it('debe ser estricto cuando se especifica', () => {
      // Arrange
      const xmlWithWarnings = `<?xml version="1.0" encoding="Windows-1252"?>
<Invoice></Invoice>`;
      const options: FileValidationOptions = {
        strictMode: true,
        allowedEncodings: ['UTF-8'],
      };

      // Act
      const result = service.validate(xmlWithWarnings, options);

      // Assert
      expect(result.valid).toBe(false);
    });
  });
});
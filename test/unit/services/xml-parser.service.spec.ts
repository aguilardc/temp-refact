import { XMLParserService } from '@/invoice/v2/services/xml-parser.service';
import {
  VALID_INVOICE_XML,
  VALID_BOLETA_XML,
  INVALID_XML,
  MALFORMED_XML,
  XML_WITHOUT_REQUIRED_FIELDS,
  INVOICE_WITH_DETRACTION_XML,
  INVOICE_WITH_USD_CURRENCY,
} from '../../fixtures/xml-samples';

describe('XMLParserService', () => {
  let service: XMLParserService;

  beforeEach(() => {
    service = new XMLParserService();
  });

  describe('Parseo básico de XML', () => {
    it('debe parsear XML válido de factura', async () => {
      // Arrange & Act
      const result = await service.parse(VALID_INVOICE_XML);

      // Assert
      expect(result).toBeDefined();
      expect(result.success).toBe(true);
      expect(result.data).toBeDefined();
    });

    it('debe parsear XML válido de boleta', async () => {
      // Arrange & Act
      const result = await service.parse(VALID_BOLETA_XML);

      // Assert
      expect(result.success).toBe(true);
      expect(result.data).toBeDefined();
    });

    it('debe fallar con XML inválido', async () => {
      // Arrange & Act
      const result = await service.parse(INVALID_XML);

      // Assert
      expect(result.success).toBe(false);
      expect(result.error).toBeDefined();
      expect(result.error).toContain('XML');
    });

    it('debe fallar con XML mal formado', async () => {
      // Arrange & Act
      const result = await service.parse(MALFORMED_XML);

      // Assert
      expect(result.success).toBe(false);
      expect(result.error).toContain('formato inválido');
    });

    it('debe fallar con string vacío', async () => {
      // Arrange & Act
      const result = await service.parse('');

      // Assert
      expect(result.success).toBe(false);
      expect(result.error).toContain('vacío');
    });
  });

  describe('Extracción de número de factura', () => {
    it('debe extraer número de factura correctamente', async () => {
      // Arrange & Act
      const result = await service.parse(VALID_INVOICE_XML);

      // Assert
      expect(result.data?.invoiceNumber).toBe('F001-00000123');
    });

    it('debe extraer número de boleta correctamente', async () => {
      // Arrange & Act
      const result = await service.parse(VALID_BOLETA_XML);

      // Assert
      expect(result.data?.invoiceNumber).toBe('B001-00000456');
    });

    it('debe separar serie y correlativo', async () => {
      // Arrange & Act
      const result = await service.parse(VALID_INVOICE_XML);

      // Assert
      expect(result.data?.serie).toBe('F001');
      expect(result.data?.correlativo).toBe('00000123');
    });
  });

  describe('Extracción de RUCs', () => {
    it('debe extraer RUC del proveedor', async () => {
      // Arrange & Act
      const result = await service.parse(VALID_INVOICE_XML);

      // Assert
      expect(result.data?.supplierRuc).toBe('20123456789');
    });

    it('debe extraer RUC del cliente', async () => {
      // Arrange & Act
      const result = await service.parse(VALID_INVOICE_XML);

      // Assert
      expect(result.data?.clientRuc).toBe('10987654321');
    });

    it('debe extraer nombres de proveedor y cliente', async () => {
      // Arrange & Act
      const result = await service.parse(VALID_INVOICE_XML);

      // Assert
      expect(result.data?.supplierName).toBe('EMPRESA PROVEEDORA SAC');
      expect(result.data?.clientName).toBe('CLIENTE PERSONA NATURAL');
    });
  });

  describe('Extracción de fechas', () => {
    it('debe extraer fecha de emisión', async () => {
      // Arrange & Act
      const result = await service.parse(VALID_INVOICE_XML);

      // Assert
      expect(result.data?.issueDate).toBe('2025-01-15');
    });

    it('debe extraer hora de emisión', async () => {
      // Arrange & Act
      const result = await service.parse(VALID_INVOICE_XML);

      // Assert
      expect(result.data?.issueTime).toBe('10:30:00');
    });

    it('debe crear timestamp combinado', async () => {
      // Arrange & Act
      const result = await service.parse(VALID_INVOICE_XML);

      // Assert
      expect(result.data?.issuedAt).toBe('2025-01-15T10:30:00');
    });

    it('debe manejar XML sin hora', async () => {
      // Arrange & Act
      const result = await service.parse(VALID_BOLETA_XML);

      // Assert
      expect(result.data?.issueDate).toBe('2025-01-15');
      expect(result.data?.issueTime).toBeUndefined();
    });
  });

  describe('Extracción de montos', () => {
    it('debe extraer subtotal correctamente', async () => {
      // Arrange & Act
      const result = await service.parse(VALID_INVOICE_XML);

      // Assert
      expect(result.data?.subtotal).toBe(100.00);
    });

    it('debe extraer impuesto correctamente', async () => {
      // Arrange & Act
      const result = await service.parse(VALID_INVOICE_XML);

      // Assert
      expect(result.data?.tax).toBe(18.00);
    });

    it('debe extraer total correctamente', async () => {
      // Arrange & Act
      const result = await service.parse(VALID_INVOICE_XML);

      // Assert
      expect(result.data?.total).toBe(118.00);
    });

    it('debe convertir montos a números', async () => {
      // Arrange & Act
      const result = await service.parse(VALID_INVOICE_XML);

      // Assert
      expect(typeof result.data?.subtotal).toBe('number');
      expect(typeof result.data?.tax).toBe('number');
      expect(typeof result.data?.total).toBe('number');
    });
  });

  describe('Extracción de moneda', () => {
    it('debe extraer moneda PEN', async () => {
      // Arrange & Act
      const result = await service.parse(VALID_INVOICE_XML);

      // Assert
      expect(result.data?.currency).toBe('PEN');
    });

    it('debe extraer moneda USD', async () => {
      // Arrange & Act
      const result = await service.parse(INVOICE_WITH_USD_CURRENCY);

      // Assert
      expect(result.data?.currency).toBe('USD');
    });

    it('debe usar PEN como default si no se especifica', async () => {
      // Arrange
      const xmlWithoutCurrency = VALID_INVOICE_XML.replace(
        '<cbc:DocumentCurrencyCode>PEN</cbc:DocumentCurrencyCode>',
        ''
      );

      // Act
      const result = await service.parse(xmlWithoutCurrency);

      // Assert
      expect(result.data?.currency).toBe('PEN');
    });
  });

  describe('Detección de tipo de comprobante', () => {
    it('debe identificar factura (código 01)', async () => {
      // Arrange & Act
      const result = await service.parse(VALID_INVOICE_XML);

      // Assert
      expect(result.data?.documentType).toBe('01');
      expect(result.data?.documentTypeName).toBe('FACTURA');
    });

    it('debe identificar boleta (código 03)', async () => {
      // Arrange & Act
      const result = await service.parse(VALID_BOLETA_XML);

      // Assert
      expect(result.data?.documentType).toBe('03');
      expect(result.data?.documentTypeName).toBe('BOLETA');
    });
  });

  describe('Extracción de detracción', () => {
    it('debe extraer monto de detracción cuando existe', async () => {
      // Arrange & Act
      const result = await service.parse(INVOICE_WITH_DETRACTION_XML);

      // Assert
      expect(result.data?.detraction).toBe(118.00);
    });

    it('debe dejar detracción como undefined si no existe', async () => {
      // Arrange & Act
      const result = await service.parse(VALID_INVOICE_XML);

      // Assert
      expect(result.data?.detraction).toBeUndefined();
    });

    it('debe extraer código de detracción', async () => {
      // Arrange & Act
      const result = await service.parse(INVOICE_WITH_DETRACTION_XML);

      // Assert
      expect(result.data?.detractionCode).toBe('037');
    });
  });

  describe('Validación de campos requeridos', () => {
    it('debe fallar si falta número de factura', async () => {
      // Arrange
      const xmlWithoutNumber = VALID_INVOICE_XML.replace(
        '<cbc:ID>F001-00000123</cbc:ID>',
        ''
      );

      // Act
      const result = await service.parse(xmlWithoutNumber);

      // Assert
      expect(result.success).toBe(false);
      expect(result.error).toContain('número');
    });

    it('debe fallar si falta fecha de emisión', async () => {
      // Arrange
      const xmlWithoutDate = VALID_INVOICE_XML.replace(
        '<cbc:IssueDate>2025-01-15</cbc:IssueDate>',
        ''
      );

      // Act
      const result = await service.parse(xmlWithoutDate);

      // Assert
      expect(result.success).toBe(false);
      expect(result.error).toContain('fecha');
    });

    it('debe fallar si falta RUC del proveedor', async () => {
      // Arrange
      const xmlWithoutSupplierRuc = VALID_INVOICE_XML.replace(
        '<cbc:ID schemeID="6">20123456789</cbc:ID>',
        '<cbc:ID schemeID="6"></cbc:ID>'
      );

      // Act
      const result = await service.parse(xmlWithoutSupplierRuc);

      // Assert
      expect(result.success).toBe(false);
      expect(result.error).toContain('proveedor');
    });

    it('debe fallar si faltan montos', async () => {
      // Arrange & Act
      const result = await service.parse(XML_WITHOUT_REQUIRED_FIELDS);

      // Assert
      expect(result.success).toBe(false);
      expect(result.error).toBeDefined();
    });
  });

  describe('Manejo de namespaces XML', () => {
    it('debe manejar correctamente namespaces UBL', async () => {
      // Arrange & Act
      const result = await service.parse(VALID_INVOICE_XML);

      // Assert
      expect(result.success).toBe(true);
    });

    it('debe extraer datos con diferentes prefijos de namespace', async () => {
      // Arrange & Act
      const result = await service.parse(VALID_INVOICE_XML);

      // Assert
      expect(result.data?.invoiceNumber).toBeDefined();
      expect(result.data?.supplierRuc).toBeDefined();
    });
  });

  describe('Performance y límites', () => {
    it('debe procesar XML grande sin timeout', async () => {
      // Arrange
      const largeXml = VALID_INVOICE_XML.repeat(10);

      // Act
      const startTime = Date.now();
      const result = await service.parse(largeXml);
      const endTime = Date.now();

      // Assert
      expect(endTime - startTime).toBeLessThan(5000); // 5 segundos max
    });

    it('debe rechazar XML excesivamente grande', async () => {
      // Arrange
      const hugeXml = 'x'.repeat(10 * 1024 * 1024); // 10MB

      // Act
      const result = await service.parse(hugeXml);

      // Assert
      expect(result.success).toBe(false);
      expect(result.error).toContain('tamaño');
    });
  });

  describe('Método parseFromBase64', () => {
    it('debe parsear XML desde base64', async () => {
      // Arrange
      const base64 = Buffer.from(VALID_INVOICE_XML).toString('base64');

      // Act
      const result = await service.parseFromBase64(base64);

      // Assert
      expect(result.success).toBe(true);
      expect(result.data?.invoiceNumber).toBe('F001-00000123');
    });

    it('debe fallar con base64 inválido', async () => {
      // Arrange
      const invalidBase64 = 'not-valid-base64!@#$';

      // Act
      const result = await service.parseFromBase64(invalidBase64);

      // Assert
      expect(result.success).toBe(false);
      expect(result.error).toContain('base64');
    });
  });
});
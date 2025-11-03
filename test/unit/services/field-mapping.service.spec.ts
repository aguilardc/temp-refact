import { FieldMappingService } from '@/invoice/v2/services/field-mapping.service';
import { FieldMappingConfig } from '@/invoice/v2/config/types/field-mapping.types';

describe('FieldMappingService', () => {
  let service: FieldMappingService;

  beforeEach(() => {
    service = new FieldMappingService();
  });

  describe('Inicialización', () => {
    it('debe crear el servicio con configuración por defecto', () => {
      // Arrange & Act & Assert
      expect(service).toBeDefined();
    });

    it('debe cargar configuración por defecto UBL 2.1', async () => {
      // Arrange & Act
      const config = await service.getConfig('2.1', 'UBL');

      // Assert
      expect(config).toBeDefined();
      expect(config.version).toBe('2.1');
      expect(config.fields.length).toBeGreaterThan(0);
    });
  });

  describe('Búsqueda de campos', () => {
    it('debe encontrar un campo usando el primer xpath', async () => {
      // Arrange
      const parsedXml = {
        ID: 'F001-00000123',
      };

      // Act
      const result = service.findField(parsedXml, 'invoiceNumber');

      // Assert
      expect(result.found).toBe(true);
      expect(result.value).toBe('F001-00000123');
      expect(result.xpath).toBeDefined();
    });

    it('debe encontrar un campo cuando está presente', async () => {
      // Arrange - Estructura real después de removeNSPrefix
      const parsedXml = {
        DocumentCurrencyCode: 'USD',
      };

      // Act
      const result = service.findField(parsedXml, 'currency');

      // Assert
      expect(result.found).toBe(true);
      expect(result.value).toBe('USD');
    });

    it('debe retornar found=false si no encuentra el campo', async () => {
      // Arrange
      const parsedXml = {
        otherField: 'value',
      };

      // Act
      const result = service.findField(parsedXml, 'invoiceNumber');

      // Assert
      expect(result.found).toBe(false);
      expect(result.value).toBeUndefined();
    });

    it('debe usar valor por defecto si no encuentra el campo', async () => {
      // Arrange
      const parsedXml = {};

      // Act
      const result = service.findField(parsedXml, 'currency');

      // Assert
      expect(result.found).toBe(true);
      expect(result.value).toBe('PEN'); // Default value
    });
  });

  describe('Búsqueda con xpaths anidados', () => {
    it('debe encontrar campos anidados con notación de punto', async () => {
      // Arrange
      const parsedXml = {
        AccountingSupplierParty: {
          Party: {
            PartyIdentification: {
              ID: '20123456789',
            },
          },
        },
      };

      // Act
      const result = service.findField(parsedXml, 'supplierRuc');

      // Assert
      expect(result.found).toBe(true);
      expect(result.value).toBe('20123456789');
    });

    it('debe manejar campos anidados que no existen', async () => {
      // Arrange
      const parsedXml = {
        AccountingSupplierParty: {},
      };

      // Act
      const result = service.findField(parsedXml, 'supplierRuc');

      // Assert
      expect(result.found).toBe(false);
    });
  });

  describe('Transformación de tipos', () => {
    it('debe convertir valores a número cuando dataType es number', async () => {
      // Arrange
      const parsedXml = {
        LegalMonetaryTotal: {
          LineExtensionAmount: '100.50',
        },
      };

      // Act
      const result = service.findField(parsedXml, 'subtotal');

      // Assert
      expect(result.found).toBe(true);
      expect(typeof result.value).toBe('number');
      expect(result.value).toBe(100.50);
    });

    it('debe mantener valores como string cuando dataType es string', async () => {
      // Arrange
      const parsedXml = {
        ID: 'F001-00000123',
      };

      // Act
      const result = service.findField(parsedXml, 'invoiceNumber');

      // Assert
      expect(result.found).toBe(true);
      expect(typeof result.value).toBe('string');
    });
  });

  describe('Validación de campos requeridos', () => {
    it('debe retornar lista de campos requeridos faltantes', async () => {
      // Arrange
      const parsedXml = {
        ID: 'F001-00000123',
        // Falta issueDate (requerido)
      };

      // Act
      const missingFields = service.validateRequiredFields(parsedXml);

      // Assert
      expect(missingFields.length).toBeGreaterThan(0);
      expect(missingFields).toContain('issueDate');
    });

    it('debe retornar array vacío si todos los campos requeridos están presentes', async () => {
      // Arrange
      const parsedXml = {
        ID: 'F001-00000123',
        IssueDate: '2025-01-15',
        AccountingSupplierParty: {
          Party: {
            PartyIdentification: { ID: '20123456789' },
          },
        },
        AccountingCustomerParty: {
          Party: {
            PartyIdentification: { ID: '10987654321' },
          },
        },
        LegalMonetaryTotal: {
          LineExtensionAmount: '100',
          PayableAmount: '118',
        },
        InvoiceTypeCode: '01',
      };

      // Act
      const missingFields = service.validateRequiredFields(parsedXml);

      // Assert
      expect(missingFields).toEqual([]);
    });
  });

  describe('Extracción completa de datos', () => {
    it('debe extraer todos los campos del XML usando el mapping', async () => {
      // Arrange
      const parsedXml = {
        ID: 'F001-00000123',
        IssueDate: '2025-01-15',
        DocumentCurrencyCode: 'PEN',
        InvoiceTypeCode: '01',
        AccountingSupplierParty: {
          Party: {
            PartyIdentification: { ID: '20123456789' },
            PartyLegalEntity: { RegistrationName: 'PROVEEDOR SAC' },
          },
        },
        AccountingCustomerParty: {
          Party: {
            PartyIdentification: { ID: '10987654321' },
            PartyLegalEntity: { RegistrationName: 'CLIENTE' },
          },
        },
        LegalMonetaryTotal: {
          LineExtensionAmount: '100.00',
          PayableAmount: '118.00',
        },
        TaxTotal: {
          TaxAmount: '18.00',
        },
      };

      // Act
      const data = service.extractAllFields(parsedXml);

      // Assert
      expect(data.invoiceNumber).toBe('F001-00000123');
      expect(data.issueDate).toBe('2025-01-15');
      expect(data.currency).toBe('PEN');
      expect(data.supplierRuc).toBe('20123456789');
      expect(data.clientRuc).toBe('10987654321');
      expect(data.subtotal).toBe(100.00);
      expect(data.total).toBe(118.00);
      expect(data.tax).toBe(18.00);
    });
  });

  describe('Configuración personalizada', () => {
    it('debe permitir cargar configuración personalizada', async () => {
      // Arrange
      const customConfig: FieldMappingConfig = {
        version: '2.1',
        documentType: 'CUSTOM',
        fields: [
          {
            targetField: 'customField',
            xpaths: ['Custom/Field'],
            dataType: 'string',
            required: false,
          },
        ],
      };

      // Act
      service.loadCustomConfig(customConfig);
      const config = await service.getConfig('2.1', 'CUSTOM');

      // Assert
      expect(config.documentType).toBe('CUSTOM');
      expect(config.fields).toHaveLength(1);
    });
  });
});
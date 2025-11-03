import {XMLMapperService} from '@/invoice/v2/services/xml-mapper.service';
import {ParsedInvoiceData} from '@/invoice/v2/services/types/xml-parser.types';
import {Invoice} from '@/invoice/v2/domain/entities/invoice.entity';
import {InvoiceDocumentType} from "@/invoice/v2/domain/enums/invoice-document-type.enum";
import {Currency} from "@/invoice/v2/domain/enums/currency.enum";
import {InvoiceStatus} from "@/invoice/v2/domain/enums/invoice-status.enum";

describe('XMLMapperService', () => {
  let service: XMLMapperService;

  beforeEach(() => {
    service = new XMLMapperService();
  });

  const validParsedData: ParsedInvoiceData = {
    invoiceNumber: 'F001-00000123',
    serie: 'F001',
    correlativo: '00000123',
    documentType: '01',
    documentTypeName: 'FACTURA',
    supplierRuc: '20123456789',
    supplierName: 'EMPRESA PROVEEDORA SAC',
    clientRuc: '10987654321',
    clientName: 'CLIENTE PERSONA NATURAL',
    issueDate: '2025-01-15',
    issueTime: '10:30:00',
    issuedAt: '2025-01-15T10:30:00',
    subtotal: 100.00,
    tax: 18.00,
    total: 118.00,
    currency: 'PEN',
  };

  describe('Mapeo básico', () => {
    it('debe mapear datos parseados a entidad Invoice', () => {
      // Arrange & Act
      const invoice = service.toInvoice(validParsedData);

      // Assert
      expect(invoice).toBeInstanceOf(Invoice);
      expect(invoice.number).toBe('F001-00000123');
      expect(invoice.serie).toBe('F001');
      expect(invoice.correlativo).toBe('00000123');
    });

    it('debe mapear tipo de documento correctamente', () => {
      // Arrange & Act
      const invoice = service.toInvoice(validParsedData);

      // Assert
      expect(invoice.documentType).toBe(InvoiceDocumentType.FACTURA);
    });

    it('debe mapear boleta correctamente', () => {
      // Arrange
      const boletaData = {
        ...validParsedData,
        documentType: '03',
        documentTypeName: 'BOLETA',
      };

      // Act
      const invoice = service.toInvoice(boletaData);

      // Assert
      expect(invoice.documentType).toBe(InvoiceDocumentType.BOLETA);
    });
  });

  describe('Mapeo de partes (supplier y customer)', () => {
    it('debe mapear proveedor correctamente', () => {
      // Arrange & Act
      const invoice = service.toInvoice(validParsedData);

      // Assert
      expect(invoice.supplier).toBeDefined();
      expect(invoice.supplier.ruc).toBe('20123456789');
      expect(invoice.supplier.name).toBe('EMPRESA PROVEEDORA SAC');
    });

    it('debe mapear cliente correctamente', () => {
      // Arrange & Act
      const invoice = service.toInvoice(validParsedData);

      // Assert
      expect(invoice.customer).toBeDefined();
      expect(invoice.customer.ruc).toBe('10987654321');
      expect(invoice.customer.name).toBe('CLIENTE PERSONA NATURAL');
    });
  });

  describe('Mapeo de fechas', () => {
    it('debe convertir fecha de emisión a Date', () => {
      // Arrange & Act
      const invoice = service.toInvoice(validParsedData);

      // Assert
      expect(invoice.issuedAt).toBeInstanceOf(Date);
      expect(invoice.issuedAt.toISOString()).toContain('2025-01-15');
    });

    it('debe manejar fecha sin hora', () => {
      // Arrange
      const dataWithoutTime = {
        ...validParsedData,
        issueTime: undefined,
        issuedAt: '2025-01-15',
      };

      // Act
      const invoice = service.toInvoice(dataWithoutTime);

      // Assert
      expect(invoice.issuedAt).toBeInstanceOf(Date);
    });

    it('debe parsear fecha de vencimiento si existe', () => {
      // Arrange
      const dataWithDueDate = {
        ...validParsedData,
        dueDate: '2025-02-15',
      };

      // Act
      const invoice = service.toInvoice(dataWithDueDate);

      // Assert
      expect(invoice.dueDate).toBeInstanceOf(Date);
      expect(invoice.dueDate?.toISOString()).toContain('2025-02-15');
    });
  });

  describe('Mapeo de montos', () => {
    it('debe mapear montos correctamente', () => {
      // Arrange & Act
      const invoice = service.toInvoice(validParsedData);

      // Assert
      expect(invoice.amounts).toBeDefined();
      expect(invoice.amounts.subtotal).toBe(100.00);
      expect(invoice.amounts.tax).toBe(18.00);
      expect(invoice.amounts.total).toBe(118.00);
    });

    it('debe redondear montos a 2 decimales', () => {
      // Arrange
      const dataWithDecimals = {
        ...validParsedData,
        subtotal: 100.12345,
        tax: 18.98765,
        total: 119.11111,
      };

      // Act
      const invoice = service.toInvoice(dataWithDecimals);

      // Assert
      expect(invoice.amounts.subtotal).toBe(100.12);
      expect(invoice.amounts.tax).toBe(18.99);
      expect(invoice.amounts.total).toBe(119.11);
    });
  });

  describe('Mapeo de moneda', () => {
    it('debe mapear moneda PEN', () => {
      // Arrange & Act
      const invoice = service.toInvoice(validParsedData);

      // Assert
      expect(invoice.currency).toBe(Currency.PEN);
    });

    it('debe mapear moneda USD', () => {
      // Arrange
      const dataWithUSD = {...validParsedData, currency: 'USD'};

      // Act
      const invoice = service.toInvoice(dataWithUSD);

      // Assert
      expect(invoice.currency).toBe(Currency.USD);
    });

    it('debe usar PEN por defecto si moneda no es válida', () => {
      // Arrange
      const dataWithInvalidCurrency = {...validParsedData, currency: 'XXX'};

      // Act
      const invoice = service.toInvoice(dataWithInvalidCurrency);

      // Assert
      expect(invoice.currency).toBe(Currency.PEN);
    });
  });

  describe('Mapeo de detracción', () => {
    it('debe mapear detracción cuando existe', () => {
      // Arrange
      const dataWithDetraction = {
        ...validParsedData,
        detraction: 11.80,
        detractionCode: '037',
      };

      // Act
      const invoice = service.toInvoice(dataWithDetraction);

      // Assert
      expect(invoice.detraction).toBeDefined();
      expect(invoice.detraction?.amount).toBe(11.80);
      expect(invoice.detraction?.code).toBe('037');
    });

    it('debe calcular porcentaje de detracción', () => {
      // Arrange
      const dataWithDetraction = {
        ...validParsedData,
        subtotal: 1000.00,
        tax: 180.00,
        total: 1180.00,
        detraction: 118.00,
        detractionCode: '037',
      };

      // Act
      const invoice = service.toInvoice(dataWithDetraction);

      // Assert
      expect(invoice.detraction?.percentage).toBe(10); // 118/1180 = 10%
    });

    it('no debe crear detracción si no existe', () => {
      // Arrange & Act
      const invoice = service.toInvoice(validParsedData);

      // Assert
      expect(invoice.detraction).toBeUndefined();
    });
  });

  describe('Estado inicial', () => {
    it('debe asignar estado PENDING por defecto', () => {
      // Arrange & Act
      const invoice = service.toInvoice(validParsedData);

      // Assert
      expect(invoice.status).toBe(InvoiceStatus.PENDING);
    });
  });

  describe('Validación de reglas de negocio', () => {
    it('debe validar que total = subtotal + tax', () => {
      // Arrange
      const invalidData = {
        ...validParsedData,
        subtotal: 100,
        tax: 18,
        total: 200, // Incorrecto!
      };

      // Act & Assert
      expect(() => service.toInvoice(invalidData)).toThrow('Total no coincide');
    });

    it('debe aceptar pequeñas diferencias de redondeo (< 0.05)', () => {
      // Arrange
      const dataWithRoundingDiff = {
        ...validParsedData,
        subtotal: 100.00,
        tax: 18.00,
        total: 118.02, // Diferencia de 0.02
      };

      // Act & Assert
      expect(() => service.toInvoice(dataWithRoundingDiff)).not.toThrow();
    });

    it('debe validar que RUC del proveedor tenga 11 dígitos', () => {
      // Arrange
      const invalidData = {
        ...validParsedData,
        supplierRuc: '123', // RUC inválido
      };

      // Act & Assert
      expect(() => service.toInvoice(invalidData)).toThrow('RUC del proveedor');
    });

    it('debe validar formato de serie', () => {
      // Arrange
      const invalidData = {
        ...validParsedData,
        serie: '123', // Serie debe ser 4 caracteres
      };

      // Act & Assert
      expect(() => service.toInvoice(invalidData)).toThrow('Serie');
    });
  });

  describe('Mapeo batch', () => {
    it('debe mapear múltiples facturas', () => {
      // Arrange
      const parsedDataArray = [
        validParsedData,
        {...validParsedData, invoiceNumber: 'F001-00000124'},
        {...validParsedData, invoiceNumber: 'F001-00000125'},
      ];

      // Act
      const invoices = service.toInvoiceArray(parsedDataArray);

      // Assert
      expect(invoices).toHaveLength(3);
      expect(invoices[0].number).toBe('F001-00000123');
      expect(invoices[1].number).toBe('F001-00000124');
      expect(invoices[2].number).toBe('F001-00000125');
    });

    it('debe continuar mapeando aunque una factura falle', () => {
      // Arrange
      const parsedDataArray = [
        validParsedData,
        {...validParsedData, supplierRuc: '123'}, // Inválido
        {...validParsedData, invoiceNumber: 'F001-00000125'},
      ];

      // Act
      const result = service.toInvoiceArraySafe(parsedDataArray);

      // Assert
      expect(result.successes).toHaveLength(2);
      expect(result.failures).toHaveLength(1);
      expect(result.failures[0].error).toContain('RUC');
    });
  });

  describe('Metadata', () => {
    it('debe permitir agregar metadata personalizada', () => {
      // Arrange
      const metadata = {
        source: 'api',
        processingTime: 1234,
      };

      // Act
      const invoice = service.toInvoice(validParsedData, metadata);

      // Assert
      expect(invoice.metadata).toBeDefined();
      expect(invoice.metadata?.source).toBe('api');
      expect(invoice.metadata?.processingTime).toBe(1234);
    });
  });
});
import { Test, TestingModule } from '@nestjs/testing';
import { InvoiceProcessingService } from './invoice-processing.service';
import { XMLParserService } from '../parsers/xml-parser.service';
import { XMLMapperService } from '../parsers/xml-mapper.service';
import { FileValidatorService } from '../validators/file-validator.service';
import { InvoiceBusinessValidatorService } from '../validators/invoice-business-validator.service';
import { DetractionCalculatorService } from '../calculators/detraction-calculator.service';
import { Invoice } from '../../entities/invoice.entity';
import { Money } from '../../entities/value-objects/money.vo';

describe('InvoiceProcessingService', () => {
    let service: InvoiceProcessingService;
    let xmlParserService: XMLParserService;
    let xmlMapperService: XMLMapperService;
    let fileValidatorService: FileValidatorService;
    let businessValidatorService: InvoiceBusinessValidatorService;
    let detractionCalculatorService: DetractionCalculatorService;

    // Mock de archivo válido
    const mockValidFile: Express.Multer.File = {
        fieldname: 'file',
        originalname: 'invoice-001.xml',
        encoding: '7bit',
        mimetype: 'application/xml',
        size: 1024,
        buffer: Buffer.from('<?xml version="1.0"?><Invoice></Invoice>'),
        stream: null as any,
        destination: '',
        filename: 'invoice-001.xml',
        path: '',
    };

    // Mock de XML parseado
    const mockParsedXML = {
        Invoice: {
            'cbc:ID': 'F001-00000123',
            'cac:AccountingSupplierParty': {
                'cac:Party': {
                    'cac:PartyIdentification': {
                        'cbc:ID': '20123456789',
                    },
                },
            },
            'cac:AccountingCustomerParty': {
                'cac:Party': {
                    'cac:PartyIdentification': {
                        'cbc:ID': '10987654321',
                    },
                    'cac:PartyName': {
                        'cbc:Name': 'Cliente Test',
                    },
                },
            },
            'cbc:IssueDate': '2025-01-15',
            'cac:LegalMonetaryTotal': {
                'cbc:PayableAmount': { _: '1180', currencyID: 'PEN' },
            },
            'cac:TaxTotal': {
                'cbc:TaxAmount': { _: '180', currencyID: 'PEN' },
                'cac:TaxSubtotal': {
                    'cbc:TaxableAmount': { _: '1000', currencyID: 'PEN' },
                },
            },
        },
    };

    // Mock de datos mapeados
    const mockMappedData = {
        number: 'F001-00000123',
        supplierRuc: '20123456789',
        clientRuc: '10987654321',
        clientName: 'Cliente Test',
        issuedAt: '2025-01-15',
        total: '1180',
        tax: '180',
        subtotal: '1000',
        currency: 'PEN',
        dueDate: '2025-02-15',
        detraction: '0',
    };

    beforeEach(async () => {
        const module: TestingModule = await Test.createTestingModule({
            providers: [
                InvoiceProcessingService,
                {
                    provide: XMLParserService,
                    useValue: {
                        parseXML: jest.fn(),
                    },
                },
                {
                    provide: XMLMapperService,
                    useValue: {
                        mapToInvoiceData: jest.fn(),
                    },
                },
                {
                    provide: FileValidatorService,
                    useValue: {
                        validateFile: jest.fn(),
                    },
                },
                {
                    provide: InvoiceBusinessValidatorService,
                    useValue: {
                        validateInvoice: jest.fn(),
                    },
                },
                {
                    provide: DetractionCalculatorService,
                    useValue: {
                        calculateDetraction: jest.fn(),
                        hasDetraction: jest.fn(),
                    },
                },
            ],
        }).compile();

        service = module.get<InvoiceProcessingService>(InvoiceProcessingService);
        xmlParserService = module.get<XMLParserService>(XMLParserService);
        xmlMapperService = module.get<XMLMapperService>(XMLMapperService);
        fileValidatorService = module.get<FileValidatorService>(FileValidatorService);
        businessValidatorService = module.get<InvoiceBusinessValidatorService>(InvoiceBusinessValidatorService);
        detractionCalculatorService = module.get<DetractionCalculatorService>(DetractionCalculatorService);
    });

    it('should be defined', () => {
        expect(service).toBeDefined();
    });

    describe('processSingleInvoice', () => {
        it('should process a valid invoice successfully', async () => {
            // Arrange
            jest.spyOn(fileValidatorService, 'validateFile').mockReturnValue({ isValid: true, errors: [] });
            jest.spyOn(xmlParserService, 'parseXML').mockResolvedValue(mockParsedXML);
            jest.spyOn(xmlMapperService, 'mapToInvoiceData').mockReturnValue(mockMappedData);
            jest.spyOn(businessValidatorService, 'validateInvoice').mockReturnValue({ isValid: true, errors: [] });
            jest.spyOn(detractionCalculatorService, 'hasDetraction').mockReturnValue(false);

            // Act
            const result = await service.processSingleInvoice(mockValidFile);

            // Assert
            expect(result.success).toBe(true);
            expect(result.fileName).toBe('invoice-001.xml');
            expect(result.invoice).toBeDefined();
            expect(result.errors).toHaveLength(0);
            expect(fileValidatorService.validateFile).toHaveBeenCalledWith(mockValidFile);
            expect(xmlParserService.parseXML).toHaveBeenCalledWith(mockValidFile.buffer);
            expect(xmlMapperService.mapToInvoiceData).toHaveBeenCalledWith(mockParsedXML);
        });

        it('should fail when file validation fails', async () => {
            // Arrange
            jest.spyOn(fileValidatorService, 'validateFile').mockReturnValue({
                isValid: false,
                errors: ['Invalid file extension'],
            });

            // Act
            const result = await service.processSingleInvoice(mockValidFile);

            // Assert
            expect(result.success).toBe(false);
            expect(result.errors).toContain('Invalid file extension');
            expect(xmlParserService.parseXML).not.toHaveBeenCalled();
        });

        it('should fail when XML parsing fails', async () => {
            // Arrange
            jest.spyOn(fileValidatorService, 'validateFile').mockReturnValue({ isValid: true, errors: [] });
            jest.spyOn(xmlParserService, 'parseXML').mockRejectedValue(new Error('Invalid XML format'));

            // Act
            const result = await service.processSingleInvoice(mockValidFile);

            // Assert
            expect(result.success).toBe(false);
            expect(result.errors.length).toBeGreaterThan(0);
            expect(result.errors[0]).toContain('XML parsing failed');
        });

        it('should fail when business validation fails', async () => {
            // Arrange
            jest.spyOn(fileValidatorService, 'validateFile').mockReturnValue({ isValid: true, errors: [] });
            jest.spyOn(xmlParserService, 'parseXML').mockResolvedValue(mockParsedXML);
            jest.spyOn(xmlMapperService, 'mapToInvoiceData').mockReturnValue(mockMappedData);
            jest.spyOn(businessValidatorService, 'validateInvoice').mockReturnValue({
                isValid: false,
                errors: ['RUC mismatch', 'Invalid total'],
            });

            // Act
            const result = await service.processSingleInvoice(mockValidFile);

            // Assert
            expect(result.success).toBe(false);
            expect(result.errors).toContain('RUC mismatch');
            expect(result.errors).toContain('Invalid total');
        });

        it('should calculate detraction when applicable', async () => {
            // Arrange
            const dataWithDetraction = {
                ...mockMappedData,
                detractionName: 'detraccion',
                amountPayment: '1060',
            };

            jest.spyOn(fileValidatorService, 'validateFile').mockReturnValue({ isValid: true, errors: [] });
            jest.spyOn(xmlParserService, 'parseXML').mockResolvedValue(mockParsedXML);
            jest.spyOn(xmlMapperService, 'mapToInvoiceData').mockReturnValue(dataWithDetraction);
            jest.spyOn(businessValidatorService, 'validateInvoice').mockReturnValue({ isValid: true, errors: [] });
            jest.spyOn(detractionCalculatorService, 'hasDetraction').mockReturnValue(true);
            jest.spyOn(detractionCalculatorService, 'calculateDetraction').mockReturnValue(Money.create(120, 'PEN'));

            // Act
            const result = await service.processSingleInvoice(mockValidFile);

            // Assert
            expect(result.success).toBe(true);
            expect(detractionCalculatorService.calculateDetraction).toHaveBeenCalled();
            expect(result.invoice?.detraction?.value).toBe(120);
        });

        it('should generate unique invoice ID', async () => {
            // Arrange
            jest.spyOn(fileValidatorService, 'validateFile').mockReturnValue({ isValid: true, errors: [] });
            jest.spyOn(xmlParserService, 'parseXML').mockResolvedValue(mockParsedXML);
            jest.spyOn(xmlMapperService, 'mapToInvoiceData').mockReturnValue(mockMappedData);
            jest.spyOn(businessValidatorService, 'validateInvoice').mockReturnValue({ isValid: true, errors: [] });
            jest.spyOn(detractionCalculatorService, 'hasDetraction').mockReturnValue(false);

            // Act
            const result = await service.processSingleInvoice(mockValidFile);

            // Assert
            expect(result.invoice?.id).toBeDefined();
            expect(result.invoice?.id).toMatch(/^INV-/);
        });

        it('should include mapped data in result', async () => {
            // Arrange
            jest.spyOn(fileValidatorService, 'validateFile').mockReturnValue({ isValid: true, errors: [] });
            jest.spyOn(xmlParserService, 'parseXML').mockResolvedValue(mockParsedXML);
            jest.spyOn(xmlMapperService, 'mapToInvoiceData').mockReturnValue(mockMappedData);
            jest.spyOn(businessValidatorService, 'validateInvoice').mockReturnValue({ isValid: true, errors: [] });
            jest.spyOn(detractionCalculatorService, 'hasDetraction').mockReturnValue(false);

            // Act
            const result = await service.processSingleInvoice(mockValidFile);

            // Assert
            expect(result.mappedData).toBeDefined();
            expect(result.mappedData.number).toBe('F001-00000123');
            expect(result.mappedData.supplierRuc).toBe('20123456789');
        });
    });

    describe('calculateFileHash', () => {
        it('should generate consistent MD5 hash for same content', () => {
            // Arrange
            const buffer = Buffer.from('test content');

            // Act
            const hash1 = service.calculateFileHash(buffer);
            const hash2 = service.calculateFileHash(buffer);

            // Assert
            expect(hash1).toBe(hash2);
            expect(hash1).toHaveLength(32); // MD5 hash length
        });

        it('should generate different hashes for different content', () => {
            // Arrange
            const buffer1 = Buffer.from('content 1');
            const buffer2 = Buffer.from('content 2');

            // Act
            const hash1 = service.calculateFileHash(buffer1);
            const hash2 = service.calculateFileHash(buffer2);

            // Assert
            expect(hash1).not.toBe(hash2);
        });

        it('should handle empty buffer', () => {
            // Arrange
            const buffer = Buffer.from('');

            // Act
            const hash = service.calculateFileHash(buffer);

            // Assert
            expect(hash).toBeDefined();
            expect(hash).toHaveLength(32);
        });
    });

    describe('generateInvoiceId', () => {
        it('should generate ID with INV prefix', () => {
            // Act
            const id = service.generateInvoiceId();

            // Assert
            expect(id).toMatch(/^INV-/);
        });

        it('should generate unique IDs', () => {
            // Act
            const id1 = service.generateInvoiceId();
            const id2 = service.generateInvoiceId();

            // Assert
            expect(id1).not.toBe(id2);
        });

        it('should generate IDs with timestamp component', () => {
            // Act
            const id = service.generateInvoiceId();

            // Assert
            // ID format: INV-{timestamp}-{random}
            const parts = id.split('-');
            expect(parts).toHaveLength(3);
            expect(parts[0]).toBe('INV');
            expect(parseInt(parts[1])).toBeGreaterThan(0);
        });
    });

    describe('error handling', () => {
        it('should handle unexpected errors gracefully', async () => {
            // Arrange
            jest.spyOn(fileValidatorService, 'validateFile').mockImplementation(() => {
                throw new Error('Unexpected error');
            });

            // Act
            const result = await service.processSingleInvoice(mockValidFile);

            // Assert
            expect(result.success).toBe(false);
            expect(result.errors.length).toBeGreaterThan(0);
        });

        it('should include error details in result', async () => {
            // Arrange
            const errorMessage = 'Database connection failed';
            jest.spyOn(fileValidatorService, 'validateFile').mockReturnValue({ isValid: true, errors: [] });
            jest.spyOn(xmlParserService, 'parseXML').mockRejectedValue(new Error(errorMessage));

            // Act
            const result = await service.processSingleInvoice(mockValidFile);

            // Assert
            expect(result.success).toBe(false);
            expect(result.errors.some(err => err.includes('parsing failed'))).toBe(true);
        });
    });

    describe('integration scenarios', () => {
        it('should process invoice with all optional fields', async () => {
            // Arrange
            const completeData = {
                ...mockMappedData,
                reference: 'REF-001',
                description: 'Test invoice',
                dueDate: '2025-02-15',
            };

            jest.spyOn(fileValidatorService, 'validateFile').mockReturnValue({ isValid: true, errors: [] });
            jest.spyOn(xmlParserService, 'parseXML').mockResolvedValue(mockParsedXML);
            jest.spyOn(xmlMapperService, 'mapToInvoiceData').mockReturnValue(completeData);
            jest.spyOn(businessValidatorService, 'validateInvoice').mockReturnValue({ isValid: true, errors: [] });
            jest.spyOn(detractionCalculatorService, 'hasDetraction').mockReturnValue(false);

            // Act
            const result = await service.processSingleInvoice(mockValidFile);

            // Assert
            expect(result.success).toBe(true);
            expect(result.invoice?.reference).toBe('REF-001');
            expect(result.invoice?.description).toBe('Test invoice');
        });

        it('should process invoice with different currencies', async () => {
            // Arrange
            const usdData = {
                ...mockMappedData,
                currency: 'USD',
            };

            jest.spyOn(fileValidatorService, 'validateFile').mockReturnValue({ isValid: true, errors: [] });
            jest.spyOn(xmlParserService, 'parseXML').mockResolvedValue(mockParsedXML);
            jest.spyOn(xmlMapperService, 'mapToInvoiceData').mockReturnValue(usdData);
            jest.spyOn(businessValidatorService, 'validateInvoice').mockReturnValue({ isValid: true, errors: [] });
            jest.spyOn(detractionCalculatorService, 'hasDetraction').mockReturnValue(false);

            // Act
            const result = await service.processSingleInvoice(mockValidFile);

            // Assert
            expect(result.success).toBe(true);
            expect(result.invoice?.total.currency).toBe('USD');
        });
    });
});
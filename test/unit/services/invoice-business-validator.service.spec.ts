import {Test, TestingModule} from '@nestjs/testing';
import {InvoiceBusinessValidatorService} from '@/invoice/v2/services/invoice-business-validator.service';
import {Invoice} from '@/invoice/v2/entities/invoice.entity';
import {RUC} from '@/invoice/v2/entities/value-objects/ruc.vo';
import {Money} from '@/invoice/v2/entities/value-objects/money.vo';
import {InvoiceDate} from '@/invoice/v2/entities/value-objects/invoice-date.vo';

describe('InvoiceBusinessValidatorService', () => {
    let service: InvoiceBusinessValidatorService;

    beforeEach(async () => {
        const module: TestingModule = await Test.createTestingModule({
            providers: [InvoiceBusinessValidatorService],
        }).compile();

        service = module.get<InvoiceBusinessValidatorService>(InvoiceBusinessValidatorService);
    });

    it('should be defined', () => {
        expect(service).toBeDefined();
    });

    describe('validateInvoice', () => {
        it('should validate a valid invoice successfully', () => {
            // Arrange
            const validInvoice = Invoice.create({
                id: 'inv-123',
                number: 'F001-00000123',
                supplierRuc: '20123456789',
                clientRuc: '10987654321',
                issuedAt: new Date('2025-01-15'),
                subtotal: 1000,
                tax: 180,
                total: 1180,
                currency: 'PEN',
                clientName: 'Cliente Test',
                dueDate: new Date('2025-02-15'),
                detraction: 0,
            });

            // Act
            const result = service.validateInvoice(validInvoice);

            // Assert
            expect(result.isValid).toBe(true);
            expect(result.errors).toHaveLength(0);
        });

        it('should reject invoice with same RUC for supplier and client', () => {
            // Arrange
            const invalidInvoice = Invoice.create({
                id: 'inv-123',
                number: 'F001-00000123',
                supplierRuc: '20123456789',
                clientRuc: '20123456789', // Mismo RUC
                issuedAt: new Date('2025-01-15'),
                subtotal: 1000,
                tax: 180,
                total: 1180,
                currency: 'PEN',
                clientName: 'Cliente Test',
                dueDate: new Date('2025-02-15'),
            });

            // Act
            const result = service.validateInvoice(invalidInvoice);

            // Assert
            expect(result.isValid).toBe(false);
            expect(result.errors).toContain('El RUC del proveedor y cliente no pueden ser iguales');
        });

        it('should reject invoice with invalid amounts', () => {
            // Arrange - Crear invoice con montos incorrectos
            // Nota: Invoice.create() NO valida automáticamente, solo crea el objeto
            const invalidInvoice = Invoice.create({
                id: 'inv-123',
                number: 'F001-00000123',
                supplierRuc: '20123456789',
                clientRuc: '10987654321',
                issuedAt: new Date('2025-01-15'),
                subtotal: 1000,
                tax: 180,
                total: 1500, // Total incorrecto (debería ser 1180)
                currency: 'PEN',
                clientName: 'Cliente Test',
                dueDate: new Date('2025-02-15'),
            });

            // Act
            const result = service.validateInvoice(invalidInvoice);

            // Assert
            expect(result.isValid).toBe(false);
            expect(result.errors).toContain('El total debe ser igual a subtotal + tax');
        });
    });

    describe('validateAmounts', () => {
        it('should validate when subtotal + tax = total', () => {
            // Arrange
            const subtotal = Money.create(1000, 'PEN');
            const tax = Money.create(180, 'PEN');
            const total = Money.create(1180, 'PEN');

            // Act
            const result = service.validateAmounts(subtotal, tax, total);

            // Assert
            expect(result.isValid).toBe(true);
            expect(result.errors).toHaveLength(0);
        });

        it('should reject when subtotal + tax ≠ total', () => {
            // Arrange
            const subtotal = Money.create(1000, 'PEN');
            const tax = Money.create(180, 'PEN');
            const total = Money.create(1200, 'PEN'); // Incorrecto

            // Act
            const result = service.validateAmounts(subtotal, tax, total);

            // Assert
            expect(result.isValid).toBe(false);
            expect(result.errors).toContain('El total debe ser igual a subtotal + tax');
        });

        it('should reject when amounts have different currencies', () => {
            // Arrange
            const subtotal = Money.create(1000, 'PEN');
            const tax = Money.create(180, 'USD'); // Moneda diferente
            const total = Money.create(1180, 'PEN');

            // Act
            const result = service.validateAmounts(subtotal, tax, total);

            // Assert
            expect(result.isValid).toBe(false);
            expect(result.errors).toContain('Todas las monedas deben ser iguales');
        });

        it('should validate zero amounts', () => {
            // Arrange
            const subtotal = Money.create(0, 'PEN');
            const tax = Money.create(0, 'PEN');
            const total = Money.create(0, 'PEN');

            // Act
            const result = service.validateAmounts(subtotal, tax, total);

            // Assert
            expect(result.isValid).toBe(true);
        });
    });

    describe('validateDates', () => {
        it('should validate when dueDate >= issuedAt', () => {
            // Arrange
            const issuedAt = InvoiceDate.create(new Date('2025-01-15'));
            const dueDate = InvoiceDate.create(new Date('2025-02-15'));

            // Act
            const result = service.validateDates(issuedAt, dueDate);

            // Assert
            expect(result.isValid).toBe(true);
            expect(result.errors).toHaveLength(0);
        });

        it('should validate when dueDate = issuedAt', () => {
            // Arrange
            const issuedAt = InvoiceDate.create(new Date('2025-01-15'));
            const dueDate = InvoiceDate.create(new Date('2025-01-15'));

            // Act
            const result = service.validateDates(issuedAt, dueDate);

            // Assert
            expect(result.isValid).toBe(true);
        });

        it('should reject when dueDate < issuedAt', () => {
            // Arrange
            const issuedAt = InvoiceDate.create(new Date('2025-02-15'));
            const dueDate = InvoiceDate.create(new Date('2025-01-15'));

            // Act
            const result = service.validateDates(issuedAt, dueDate);

            // Assert
            expect(result.isValid).toBe(false);
            expect(result.errors).toContain('La fecha de vencimiento debe ser mayor o igual a la fecha de emisión');
        });

        it('should reject invoices issued too far in the past', () => {
            // Arrange
            const issuedAt = InvoiceDate.create(new Date('2020-01-15')); // 5 años atrás
            const dueDate = InvoiceDate.create(new Date('2020-02-15'));

            // Act
            const result = service.validateDates(issuedAt, dueDate);

            // Assert
            expect(result.isValid).toBe(false);
            expect(result.errors).toContain('La fecha de emisión no puede ser mayor a 2 años en el pasado');
        });

        it('should reject invoices issued in the future', () => {
            // Arrange
            const issuedAt = InvoiceDate.create(new Date('2030-01-15'));
            const dueDate = InvoiceDate.create(new Date('2030-02-15'));

            // Act
            const result = service.validateDates(issuedAt, dueDate);

            // Assert
            expect(result.isValid).toBe(false);
            expect(result.errors).toContain('La fecha de emisión no puede ser futura');
        });
    });

    describe('validateDetraction', () => {
        it('should validate detraction when <= total', () => {
            // Arrange
            const detraction = Money.create(100, 'PEN');
            const total = Money.create(1180, 'PEN');

            // Act
            const result = service.validateDetraction(detraction, total);

            // Assert
            expect(result.isValid).toBe(true);
            expect(result.errors).toHaveLength(0);
        });

        it('should validate zero detraction', () => {
            // Arrange
            const detraction = Money.create(0, 'PEN');
            const total = Money.create(1180, 'PEN');

            // Act
            const result = service.validateDetraction(detraction, total);

            // Assert
            expect(result.isValid).toBe(true);
        });

        it('should reject detraction > total', () => {
            // Arrange
            const detraction = Money.create(1500, 'PEN');
            const total = Money.create(1180, 'PEN');

            // Act
            const result = service.validateDetraction(detraction, total);

            // Assert
            expect(result.isValid).toBe(false);
            expect(result.errors).toContain('La detracción no puede ser mayor al total');
        });

        it('should reject when detraction and total have different currencies', () => {
            // Arrange
            const detraction = Money.create(100, 'USD');
            const total = Money.create(1180, 'PEN');

            // Act
            const result = service.validateDetraction(detraction, total);

            // Assert
            expect(result.isValid).toBe(false);
            expect(result.errors).toContain('La moneda de la detracción debe coincidir con el total');
        });
    });

    describe('validateRUCs', () => {
        it('should validate valid supplier and client RUCs', () => {
            // Arrange
            const supplierRuc = RUC.create('20123456789');
            const clientRuc = RUC.create('10987654321');

            // Act
            const result = service.validateRUCs(supplierRuc, clientRuc);

            // Assert
            expect(result.isValid).toBe(true);
            expect(result.errors).toHaveLength(0);
        });

        it('should reject when supplier and client have same RUC', () => {
            // Arrange
            const supplierRuc = RUC.create('20123456789');
            const clientRuc = RUC.create('20123456789');

            // Act
            const result = service.validateRUCs(supplierRuc, clientRuc);

            // Assert
            expect(result.isValid).toBe(false);
            expect(result.errors).toContain('El RUC del proveedor y cliente no pueden ser iguales');
        });

        it('should validate supplier RUC with prefix 20 (empresa)', () => {
            // Arrange
            const supplierRuc = RUC.create('20123456789');
            const clientRuc = RUC.create('10987654321');

            // Act
            const result = service.validateRUCs(supplierRuc, clientRuc);

            // Assert
            expect(result.isValid).toBe(true);
        });

        it('should validate client RUC with prefix 10 (persona natural)', () => {
            // Arrange
            const supplierRuc = RUC.create('20123456789');
            const clientRuc = RUC.create('10987654321');

            // Act
            const result = service.validateRUCs(supplierRuc, clientRuc);

            // Assert
            expect(result.isValid).toBe(true);
        });

        it('should validate client RUC with prefix 20 (empresa)', () => {
            // Arrange
            const supplierRuc = RUC.create('20111111111');
            const clientRuc = RUC.create('20222222222');

            // Act
            const result = service.validateRUCs(supplierRuc, clientRuc);

            // Assert
            expect(result.isValid).toBe(true);
        });
    });

    describe('validateSUNATBusinessRules', () => {
        it('should validate invoice following all SUNAT rules', () => {
            // Arrange
            const invoice = Invoice.create({
                id: 'inv-123',
                number: 'F001-00000123',
                supplierRuc: '20123456789',
                clientRuc: '10987654321',
                issuedAt: new Date('2025-01-15'),
                subtotal: 1000,
                tax: 180,
                total: 1180,
                currency: 'PEN',
                clientName: 'Cliente Test',
                dueDate: new Date('2025-02-15'),
                detraction: 100,
            });

            // Act
            const result = service.validateSUNATBusinessRules(invoice);

            // Assert
            expect(result.isValid).toBe(true);
            expect(result.errors).toHaveLength(0);
        });

        it('should accumulate multiple validation errors', () => {
            // Arrange
            const invoice = Invoice.create({
                id: 'inv-123',
                number: 'F001-00000123',
                supplierRuc: '20123456789',
                clientRuc: '20123456789', // Mismo RUC
                issuedAt: new Date('2025-02-15'),
                subtotal: 1000,
                tax: 180,
                total: 1180,
                currency: 'PEN',
                clientName: 'Cliente Test',
                dueDate: new Date('2025-01-15'), // Fecha de vencimiento menor
                detraction: 2000, // Detracción mayor al total
            });

            // Act
            const result = service.validateSUNATBusinessRules(invoice);

            // Assert
            expect(result.isValid).toBe(false);
            expect(result.errors.length).toBeGreaterThan(1);
            expect(result.errors).toContain('El RUC del proveedor y cliente no pueden ser iguales');
            expect(result.errors).toContain('La fecha de vencimiento debe ser mayor o igual a la fecha de emisión');
            expect(result.errors).toContain('La detracción no puede ser mayor al total');
        });
    });

    describe('validateTaxCalculation', () => {
        it('should validate correct 18% IGV calculation', () => {
            // Arrange
            const subtotal = Money.create(1000, 'PEN');
            const tax = Money.create(180, 'PEN'); // 18% de 1000

            // Act
            const result = service.validateTaxCalculation(subtotal, tax);

            // Assert
            expect(result.isValid).toBe(true);
        });

        it('should allow small rounding differences in tax calculation', () => {
            // Arrange
            const subtotal = Money.create(1000.33, 'PEN');
            const tax = Money.create(180.06, 'PEN'); // 18% con redondeo

            // Act
            const result = service.validateTaxCalculation(subtotal, tax);

            // Assert
            expect(result.isValid).toBe(true);
        });

        it('should reject incorrect tax calculation', () => {
            // Arrange
            const subtotal = Money.create(1000, 'PEN');
            const tax = Money.create(200, 'PEN'); // Incorrecto (debería ser 180)

            // Act
            const result = service.validateTaxCalculation(subtotal, tax);

            // Assert
            expect(result.isValid).toBe(false);
            expect(result.errors).toContain('El IGV debe ser 18% del subtotal');
        });

        it('should validate zero tax for zero subtotal', () => {
            // Arrange
            const subtotal = Money.create(0, 'PEN');
            const tax = Money.create(0, 'PEN');

            // Act
            const result = service.validateTaxCalculation(subtotal, tax);

            // Assert
            expect(result.isValid).toBe(true);
        });
    });
});
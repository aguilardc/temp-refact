import { Invoice } from '@/invoice/v2/entities/invoice.entity';

describe('Invoice Entity', () => {
    const validInvoiceParams = {
        id: 'inv_123',
        number: 'F001-00000123',
        supplierRuc: '20123456789',
        clientRuc: '10987654321',
        issuedAt: new Date('2025-01-15'),
        subtotal: 100,
        tax: 18,
        total: 118,
        currency: 'PEN',
        clientName: 'John Doe SAC',
    };

    describe('Creación de factura', () => {
        it('debe crear una factura válida con parámetros mínimos', () => {
            // Arrange & Act
            const invoice = Invoice.create(validInvoiceParams);

            // Assert
            expect(invoice).toBeDefined();
            expect(invoice.id).toBe('inv_123');
            expect(invoice.number.value).toBe('F001-00000123');
            expect(invoice.supplierRuc.value).toBe('20123456789');
            expect(invoice.clientRuc.value).toBe('10987654321');
            expect(invoice.subtotal.value).toBe(100);
            expect(invoice.tax.value).toBe(18);
            expect(invoice.total.value).toBe(118);
            expect(invoice.clientName).toBe('John Doe SAC');
            expect(invoice.status.isPending()).toBe(true);
        });

        it('debe crear una factura con todos los campos opcionales', () => {
            // Arrange
            const paramsWithOptional = {
                ...validInvoiceParams,
                dueDate: new Date('2025-02-15'),
                reference: 'PO-2025-001',
                detraction: 11.8,
                description: 'Servicios de consultoría',
            };

            // Act
            const invoice = Invoice.create(paramsWithOptional);

            // Assert
            expect(invoice.dueDate?.toDateString()).toBe('2025-02-15');
            expect(invoice.reference).toBe('PO-2025-001');
            expect(invoice.detraction?.value).toBe(11.8);
            expect(invoice.description).toBe('Servicios de consultoría');
        });

        it('debe crear factura con estado PENDING por defecto', () => {
            // Arrange & Act
            const invoice = Invoice.create(validInvoiceParams);

            // Assert
            expect(invoice.status.isPending()).toBe(true);
            expect(invoice.isPending()).toBe(true);
        });
    });

    describe('Validación de montos', () => {
        it('debe validar que subtotal + tax = total', () => {
            // Arrange
            const invoice = Invoice.create(validInvoiceParams);

            // Act & Assert
            expect(() => invoice.validate()).not.toThrow();
        });

        it('debe lanzar error si subtotal + tax ≠ total', () => {
            // Arrange
            const invalidParams = {
                ...validInvoiceParams,
                subtotal: 100,
                tax: 18,
                total: 120, // Incorrecto: debería ser 118
            };
            const invoice = Invoice.create(invalidParams);

            // Act & Assert
            expect(() => invoice.validate()).toThrow('Invoice total mismatch');
        });

        it('debe aceptar montos con diferencia menor a 1 centavo (redondeo)', () => {
            // Arrange
            const params = {
                ...validInvoiceParams,
                subtotal: 100.00,
                tax: 18.00,
                total: 118.00,
            };
            const invoice = Invoice.create(params);

            // Act & Assert
            expect(() => invoice.validate()).not.toThrow();
        });

        it('debe validar que detracción no sea mayor que el total', () => {
            // Arrange
            const invalidParams = {
                ...validInvoiceParams,
                detraction: 150, // Mayor que total (118)
            };
            const invoice = Invoice.create(invalidParams);

            // Act & Assert
            expect(() => invoice.validate()).toThrow(
                'Detraction amount cannot be greater than total'
            );
        });

        it('debe permitir detracción igual al total', () => {
            // Arrange
            const params = {
                ...validInvoiceParams,
                detraction: 118, // Igual al total
            };
            const invoice = Invoice.create(params);

            // Act & Assert
            expect(() => invoice.validate()).not.toThrow();
        });

        it('debe permitir detracción menor al total', () => {
            // Arrange
            const params = {
                ...validInvoiceParams,
                detraction: 50,
            };
            const invoice = Invoice.create(params);

            // Act & Assert
            expect(() => invoice.validate()).not.toThrow();
        });
    });

    describe('Validación de fechas', () => {
        it('debe validar que dueDate no sea anterior a issuedAt', () => {
            // Arrange
            const invalidParams = {
                ...validInvoiceParams,
                issuedAt: new Date('2025-02-15'),
                dueDate: new Date('2025-01-15'), // Anterior a issuedAt
            };
            const invoice = Invoice.create(invalidParams);

            // Act & Assert
            expect(() => invoice.validate()).toThrow('Due date cannot be before issue date');
        });

        it('debe permitir dueDate igual a issuedAt', () => {
            // Arrange
            const params = {
                ...validInvoiceParams,
                issuedAt: new Date('2025-01-15'),
                dueDate: new Date('2025-01-15'),
            };
            const invoice = Invoice.create(params);

            // Act & Assert
            expect(() => invoice.validate()).not.toThrow();
        });

        it('debe permitir dueDate posterior a issuedAt', () => {
            // Arrange
            const params = {
                ...validInvoiceParams,
                issuedAt: new Date('2025-01-15'),
                dueDate: new Date('2025-02-15'),
            };
            const invoice = Invoice.create(params);

            // Act & Assert
            expect(() => invoice.validate()).not.toThrow();
        });

        it('debe permitir factura sin dueDate', () => {
            // Arrange
            const invoice = Invoice.create(validInvoiceParams);

            // Act & Assert
            expect(() => invoice.validate()).not.toThrow();
            expect(invoice.dueDate).toBeUndefined();
        });
    });

    describe('Cambios de estado', () => {
        it('debe cambiar estado a VERIFIED', () => {
            // Arrange
            const invoice = Invoice.create(validInvoiceParams);

            // Act
            invoice.markAsVerified();

            // Assert
            expect(invoice.status.isVerified()).toBe(true);
            expect(invoice.isVerified()).toBe(true);
        });

        it('debe cambiar estado a ERROR con razón', () => {
            // Arrange
            const invoice = Invoice.create(validInvoiceParams);
            const errorReason = 'Cavali integration failed';

            // Act
            invoice.markAsError(errorReason);

            // Assert
            expect(invoice.status.isError()).toBe(true);
            expect(invoice.isError()).toBe(true);
            expect(invoice.status.errorReason).toBe(errorReason);
        });

        it('debe mantener estado PENDING inicialmente', () => {
            // Arrange
            const invoice = Invoice.create(validInvoiceParams);

            // Act & Assert
            expect(invoice.isPending()).toBe(true);
            expect(invoice.isVerified()).toBe(false);
            expect(invoice.isError()).toBe(false);
        });
    });

    describe('Generación de ID único', () => {
        it('debe generar ID único en formato {supplierRuc}-{invoiceNumber}-{issuedDate}', () => {
            // Arrange
            const invoice = Invoice.create(validInvoiceParams);

            // Act
            const uniqueId = invoice.generateUniqueId();

            // Assert
            expect(uniqueId).toBe('20123456789-F001-00000123-2025-01-15');
        });

        it('debe generar IDs diferentes para facturas diferentes', () => {
            // Arrange
            const invoice1 = Invoice.create(validInvoiceParams);
            const invoice2 = Invoice.create({
                ...validInvoiceParams,
                number: 'F001-00000124',
            });

            // Act
            const uniqueId1 = invoice1.generateUniqueId();
            const uniqueId2 = invoice2.generateUniqueId();

            // Assert
            expect(uniqueId1).not.toBe(uniqueId2);
        });

        it('debe generar mismo ID para facturas con mismos datos', () => {
            // Arrange
            const invoice1 = Invoice.create(validInvoiceParams);
            const invoice2 = Invoice.create(validInvoiceParams);

            // Act
            const uniqueId1 = invoice1.generateUniqueId();
            const uniqueId2 = invoice2.generateUniqueId();

            // Assert
            expect(uniqueId1).toBe(uniqueId2);
        });
    });

    describe('Getters', () => {
        it('debe obtener todos los campos básicos correctamente', () => {
            // Arrange & Act
            const invoice = Invoice.create(validInvoiceParams);

            // Assert
            expect(invoice.id).toBe('inv_123');
            expect(invoice.number.value).toBe('F001-00000123');
            expect(invoice.supplierRuc.value).toBe('20123456789');
            expect(invoice.clientRuc.value).toBe('10987654321');
            expect(invoice.subtotal.value).toBe(100);
            expect(invoice.tax.value).toBe(18);
            expect(invoice.total.value).toBe(118);
            expect(invoice.clientName).toBe('John Doe SAC');
        });

        it('debe retornar undefined para campos opcionales no proporcionados', () => {
            // Arrange & Act
            const invoice = Invoice.create(validInvoiceParams);

            // Assert
            expect(invoice.dueDate).toBeUndefined();
            expect(invoice.reference).toBeUndefined();
            expect(invoice.detraction).toBeUndefined();
            expect(invoice.description).toBeUndefined();
        });
    });

    describe('Serialización JSON', () => {
        it('debe serializar correctamente a JSON', () => {
            // Arrange
            const invoice = Invoice.create(validInvoiceParams);

            // Act
            const json = invoice.toJSON();

            // Assert
            expect(json).toEqual({
                id: 'inv_123',
                number: 'F001-00000123',
                supplierRuc: '20123456789',
                clientRuc: '10987654321',
                issuedAt: validInvoiceParams.issuedAt.toISOString(),
                subtotal: 100,
                tax: 18,
                total: 118,
                currency: 'PEN',
                status: 'PENDING',
                clientName: 'John Doe SAC',
                dueDate: undefined,
                reference: undefined,
                detraction: undefined,
                description: undefined,
            });
        });

        it('debe serializar correctamente con campos opcionales', () => {
            // Arrange
            const params = {
                ...validInvoiceParams,
                dueDate: new Date('2025-02-15'),
                reference: 'PO-001',
                detraction: 10,
                description: 'Test description',
            };
            const invoice = Invoice.create(params);

            // Act
            const json = invoice.toJSON();

            // Assert
            expect(json.dueDate).toBe(params.dueDate.toISOString());
            expect(json.reference).toBe('PO-001');
            expect(json.detraction).toBe(10);
            expect(json.description).toBe('Test description');
        });
    });

    describe('Casos edge', () => {
        it('debe manejar montos con decimales', () => {
            // Arrange
            const params = {
                ...validInvoiceParams,
                subtotal: 99.99,
                tax: 17.99,
                total: 117.98,
            };

            // Act
            const invoice = Invoice.create(params);

            // Assert
            expect(invoice.subtotal.value).toBe(99.99);
            expect(invoice.tax.value).toBe(17.99);
            expect(invoice.total.value).toBe(117.98);
        });

        it('debe manejar facturas con monto cero en detracción', () => {
            // Arrange
            const params = {
                ...validInvoiceParams,
                detraction: 0,
            };

            // Act
            const invoice = Invoice.create(params);

            // Assert
            expect(invoice.detraction?.value).toBe(0);
        });

        it('debe manejar nombres de cliente largos', () => {
            // Arrange
            const longName = 'A'.repeat(200);
            const params = {
                ...validInvoiceParams,
                clientName: longName,
            };

            // Act
            const invoice = Invoice.create(params);

            // Assert
            expect(invoice.clientName).toBe(longName);
        });

        it('debe manejar descripciones largas', () => {
            // Arrange
            const longDescription = 'X'.repeat(1000);
            const params = {
                ...validInvoiceParams,
                description: longDescription,
            };

            // Act
            const invoice = Invoice.create(params);

            // Assert
            expect(invoice.description).toBe(longDescription);
        });
    });

    describe('Integración con Value Objects', () => {
        it('debe usar RUC Value Object correctamente', () => {
            // Arrange & Act
            const invoice = Invoice.create(validInvoiceParams);

            // Assert
            expect(invoice.supplierRuc.contributorType).toBe('RUC - Persona Jurídica');
            expect(invoice.clientRuc.contributorType).toBe('DNI');
        });

        it('debe usar InvoiceNumber Value Object correctamente', () => {
            // Arrange & Act
            const invoice = Invoice.create(validInvoiceParams);

            // Assert
            expect(invoice.number.series).toBe('F001');
            expect(invoice.number.correlative).toBe('00000123');
        });

        it('debe usar Money Value Object correctamente', () => {
            // Arrange & Act
            const invoice = Invoice.create(validInvoiceParams);

            // Assert
            expect(invoice.total.currency).toBe('PEN');
            expect(invoice.total.toString()).toBe('PEN 118.00');
        });

        it('debe usar InvoiceDate Value Object correctamente', () => {
            // Arrange & Act
            const invoice = Invoice.create(validInvoiceParams);

            // Assert
            expect(invoice.issuedAt.toDateString()).toBe('2025-01-15');
        });
    });
});